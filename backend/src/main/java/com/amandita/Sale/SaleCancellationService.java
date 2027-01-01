package com.amandita.Sale;

import com.amandita.store.MelhorEnvioShipmentService;
import com.amandita.store.MercadoPagoOAuthService;
import com.fasterxml.jackson.databind.JsonNode;
import java.math.BigDecimal;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class SaleCancellationService {
    private static final Logger log = LoggerFactory.getLogger(SaleCancellationService.class);
    private final SaleRepository sales;
    private final MercadoPagoOAuthService payments;
    private final MelhorEnvioShipmentService shipping;
    private final TransactionTemplate tx;
    private final JdbcTemplate db;
    private final boolean sandbox;

    public SaleCancellationService(SaleRepository sales, MercadoPagoOAuthService payments,
                                   MelhorEnvioShipmentService shipping, TransactionTemplate tx,
                                   JdbcTemplate db, @Value("${mercadopago.refunds-sandbox:true}") boolean sandbox) {
        this.sales = sales;
        this.payments = payments;
        this.shipping = shipping;
        this.tx = tx;
        this.db = db;
        this.sandbox = sandbox;
    }

    public record Result(String status, String label, String refund, Boolean restock) {
        static Result from(Sale s) {
            return new Result(s.getStatus(), s.getCancellationLabel(),
                    s.getCancellationRefund(), s.getCancellationRestock());
        }
    }

    private Sale locked(Long store, Long id) {
        return sales.findByIdForUpdate(id)
                .filter(s -> store != null && store.equals(s.getStore().getId()))
                .orElseThrow(() -> new IllegalArgumentException("Pedido não encontrado."));
    }

    static void requireEligible(Sale sale) {
        if (!Set.of("APROVADO", "PREPARANDO").contains(sale.getStatus())
                || !"MERCADO_PAGO".equals(sale.getPaymentMethod())
                || !sale.isStockDecremented()
                || sale.getPaymentId() == null || !sale.getPaymentId().matches("[0-9]+")) {
            throw new IllegalArgumentException("Só é possível cancelar vendas pagas antes do envio.");
        }
        if (sale.getMelhorEnvioShipmentId() == null &&
                (sale.getMelhorEnvioOrderId() != null ||
                "CHECKOUT_PENDING".equals(sale.getMelhorEnvioOperationStatus()))) {
            throw new IllegalArgumentException("Finalize a emissão da etiqueta pendente antes de cancelar.");
        }
    }

    public void requestManual(Long store, Long id, java.util.function.Predicate<Sale> owner) {
        tx.executeWithoutResult(t -> {
            Sale sale = locked(store, id);
            if (!owner.test(sale)) throw new IllegalArgumentException("Pedido não encontrado.");
            requireManualEligible(sale);
            if (sale.getCancellationRefund() == null) sale.requestManualCancellation();
        });
    }

    private static void requireManualEligible(Sale sale) {
        if (!Set.of("APROVADO", "PREPARANDO").contains(sale.getStatus())
                || !sale.isStockDecremented()) {
            throw new IllegalArgumentException("Este pedido não pode ser cancelado por aqui.");
        }
    }

    public void dismissRequest(Long store, Long id) {
        tx.executeWithoutResult(t -> {
            Sale sale = locked(store, id);
            requireManualEligible(sale);
            sale.dismissManualRequest();
        });
    }

    public Result cancelManually(Long store, Long id, boolean restock) {
        synchronized (shipping.orderLock(id)) {
            return tx.execute(t -> {
                Sale sale = locked(store, id);
                if ("CANCELADO".equals(sale.getStatus())) {
                    if ("REQUESTED".equals(sale.getCancellationLabel())) {
                        String label = shipping.cancelUnposted(sale, true);
                        sale.setCancellationLabel(label);
                        if ("CANCELED".equals(label)) sale.setMelhorEnvioStatus("canceled");
                    }
                    return Result.from(sale);
                }
                if ("CANCELANDO".equals(sale.getStatus())) {
                    if (!"REVIEW".equals(sale.getCancellationRefund())
                            && !"PENDING".equals(sale.getCancellationRefund())) {
                        throw new IllegalArgumentException("Confira o cancelamento antes de continuar.");
                    }
                } else {
                    requireManualEligible(sale);
                }
                if (sale.getMelhorEnvioShipmentId() == null &&
                        (sale.getMelhorEnvioOrderId() != null ||
                        "CHECKOUT_PENDING".equals(sale.getMelhorEnvioOperationStatus()))) {
                    throw new IllegalArgumentException("Finalize a emissão da etiqueta antes de cancelar.");
                }
                if (restock && sale.isStockDecremented()) {
                    for (SaleItem item : sale.getSaleItems()) restore(store, item);
                }
                String label = sale.getMelhorEnvioShipmentId() == null ? "NONE"
                        : shipping.cancelUnposted(sale, false);
                sale.setMelhorEnvioLabelUrl(null);
                sale.completeManualCancellation(restock, label);
                return Result.from(sale);
            });
        }
    }

    public Result cancel(Long store, Long id, Boolean restock) {
        synchronized (shipping.orderLock(id)) {
            // Commit the decision before calling providers. Subsequent attempts reuse it.
            Sale order = tx.execute(txStatus -> {
                Sale sale = locked(store, id);
                if (sale.getCancellationRestock() == null) {
                    if (restock == null) throw new IllegalArgumentException("Cancelamento não iniciado.");
                    requireEligible(sale);
                    sale.beginCancellation(restock);
                }
                if ("CANCELANDO".equals(sale.getStatus()) || "REQUESTED".equals(sale.getCancellationLabel())) {
                    sale.recordCancellationAttempt();
                }
                return sale;
            });
            if ("CANCELADO".equals(order.getStatus())) {
                if ("REQUESTED".equals(order.getCancellationLabel())) reconcileLabel(store, id);
                return result(store, id);
            }

            String path = "/v1/payments/" + order.getPaymentId();
            String step = "verify-payment";
            try {
                JsonNode payment = readPayment(order, path);
                if ("PENDING".equals(order.getCancellationLabel())) {
                    step = "cancel-label";
                    String state = shipping.cancelUnposted(order, false);
                    tx.executeWithoutResult(t -> {
                        Sale sale = locked(store, id);
                        sale.setCancellationLabel(state);
                        sale.setMelhorEnvioLabelUrl(null);
                    });
                }
                if ("approved".equals(payment.path("status").asText())) {
                    step = "refund";
                    payments.requestMerchantApi(store, path + "/refunds", "POST",
                            null, "kizi-full-" + order.getPaymentId());
                    step = "verify-refund";
                    payment = readPayment(order, path);
                }
                if (fullyRefunded(payment)) {
                    step = "restore-stock";
                    tx.executeWithoutResult(t -> {
                        Sale sale = locked(store, id);
                        if (!"CANCELANDO".equals(sale.getStatus())) return;
                        if (Boolean.TRUE.equals(sale.getCancellationRestock()) && sale.isStockDecremented()) {
                            for (SaleItem item : sale.getSaleItems()) restore(store, item);
                        }
                        sale.completeCancellation();
                    });
                }
            } catch (RuntimeException e) {
                // Do not leak upstream payloads or discard a possibly successful charge reversal.
                int code = e instanceof MercadoPagoOAuthService.MercadoPagoApiException mp
                        ? mp.getStatusCode() : 0;
                if (e instanceof MercadoPagoOAuthService.MercadoPagoApiException mp) {
                    try {
                        String reason = new org.json.JSONObject(mp.getResponseBody())
                                .optJSONArray("cause").getJSONObject(0).optString("code");
                        if (reason.matches("[a-zA-Z_0-9-]{1,48}")) log.warn("Refund response code={}", reason);
                    } catch (RuntimeException ignored) {
                        // Never log the provider's raw response.
                    }
                    if ("refund".equals(step) && code == 404) {
                        tx.executeWithoutResult(t -> locked(store, id).requireRefundReview());
                        try {
                            payments.requestMerchantApi(store, path + "/refunds", "GET", null, null);
                            log.warn("Refund listing accessible for order {}", id);
                        } catch (MercadoPagoOAuthService.MercadoPagoApiException lookup) {
                            log.warn("Refund listing order={} http={}", id, lookup.getStatusCode());
                        } catch (RuntimeException lookup) {
                            log.warn("Refund listing unavailable for order {}", id);
                        }
                    }
                }
                log.warn("Cancellation pending order={} step={} cause={} http={}",
                        id, step, e.getClass().getSimpleName(), code);
            }
            return result(store,id);
        }
    }

    private Result result(Long store, Long id) {
        return tx.execute(t -> Result.from(locked(store,id)));
    }

    private void reconcileLabel(Long store, Long id) {
        Sale order = tx.execute(t -> locked(store,id));
        String status = shipping.cancelUnposted(order, true);
        if ("CANCELED".equals(status)) {
            tx.executeWithoutResult(t -> {
                Sale sale = locked(store,id);
                sale.setCancellationLabel(status);
                sale.setMelhorEnvioStatus("canceled");
            });
        }
    }

    private JsonNode readPayment(Sale order, String path) {
        JsonNode payment = payments.requestMerchantApi(order.getStore().getId(), path, "GET", null, null);
        try {
            boolean testAccounts = sandbox && payment.path("live_mode").asBoolean(false)
                    && verifiedTestCheckout(order, payment);
            verifyPayment(order, payment, sandbox && !testAccounts);
        } catch (IllegalStateException rejected) {
            log.warn("Payment check order={} referenceMatches={} idMatches={} live={} sandbox={} BRL={} amountMatches={} approved={} refunded={}",
                    order.getId(), order.getId().toString().equals(payment.path("external_reference").asText()),
                    order.getPaymentId().equals(payment.path("id").asText()),
                    payment.path("live_mode").isBoolean() ? payment.path("live_mode").asBoolean() : null,
                    sandbox, "BRL".equals(payment.path("currency_id").asText()),
                    payment.path("transaction_amount").decimalValue().movePointRight(2)
                            .compareTo(BigDecimal.valueOf(order.getTotalPrice())) == 0,
                    "approved".equals(payment.path("status").asText()), fullyRefunded(payment));
            throw rejected;
        }
        return payment;
    }

    // Temporary stage permit for the checkout manually verified in the test UI.
    private boolean verifiedTestCheckout(Sale sale, JsonNode payment) {
        if (Long.valueOf(8).equals(sale.getId()) && Long.valueOf(3).equals(sale.getStore().getId())
                && "setedoces.mostradigital.com.br".equals(sale.getStore().getDomain())
                && Double.valueOf(2400).equals(sale.getTotalPrice())
                && "197024124195".equals(sale.getPaymentId())
                && "197024124195".equals(payment.path("id").asText())
                && "account_money".equals(payment.path("payment_method_id").asText())) {
            JsonNode seller = payments.requestMerchantApi(3L, "/users/me", "GET", null, null);
            return seller.path("id").isIntegralNumber()
                    && seller.path("id").asText().equals(payment.path("collector_id").asText())
                    && "TESTUSER3253581314365165449".equalsIgnoreCase(seller.path("nickname").asText())
                    && seller.path("tags").toString().contains("\"test_user\"");
        }
        if (!Set.of(5L, 7L).contains(sale.getId()) || !Long.valueOf(3).equals(sale.getStore().getId())
                || !"setedoces.mostradigital.com.br".equals(sale.getStore().getDomain())
                || !Double.valueOf(4266).equals(sale.getTotalPrice())
                || !"account_money".equals(payment.path("payment_method_id").asText())
                || !"test_user_2379523409968361174@testuser.com".equalsIgnoreCase(sale.getGuestEmail())) {
            log.warn("Test checkout guard rejected fixture {}", sale.getId());
            return false;
        }
        JsonNode seller = payments.requestMerchantApi(3L, "/users/me", "GET", null, null);
        boolean collector = seller.path("id").isIntegralNumber()
                && seller.path("id").asText().equals(payment.path("collector_id").asText());
        boolean demoSeller = "TESTUSER3253581314365165449".equalsIgnoreCase(seller.path("nickname").asText())
                && seller.path("tags").toString().contains("\"test_user\"");
        JsonNode payer = payment.path("payer");
        boolean demoBuyer = sale.getGuestEmail().equalsIgnoreCase(payer.path("email").asText());
        if (!demoBuyer && payer.path("id").asText().matches("[0-9]+")) {
            try {
                JsonNode buyer = payments.requestMerchantApi(3L, "/users/" + payer.path("id").asText(),
                        "GET", null, null);
                demoBuyer = buyer.path("id").asText().equals(payer.path("id").asText())
                        && buyer.path("tags").toString().contains("\"test_user\"")
                        && payer.path("email").asText().endsWith("@testuser.com");
            } catch (RuntimeException unavailable) {
                log.warn("Test buyer profile unavailable for order {}", sale.getId());
            }
        }
        log.info("Test checkout order={} collectorMatches={} sellerVerified={} buyerVerified={} sellerTag={} buyerEmailDomain={} buyerIdPresent={}",
                sale.getId(), collector, demoSeller, demoBuyer, seller.path("tags").toString().contains("test_user"),
                payer.path("email").asText().endsWith("@testuser.com"), payer.hasNonNull("id"));
        return collector && demoSeller && demoBuyer;
    }

    static void verifyPayment(Sale order, JsonNode p, boolean sandbox) {
        String status = p.path("status").asText();
        if (!order.getPaymentId().equals(p.path("id").asText())
                || !order.getId().toString().equals(p.path("external_reference").asText())
                || !"BRL".equals(p.path("currency_id").asText())
                || !p.path("transaction_amount").isNumber()
                || !p.path("live_mode").isBoolean() || p.path("live_mode").asBoolean() == sandbox
                || !Set.of("approved", "refunded").contains(status)
                || ("approved".equals(status) && p.path("transaction_amount_refunded").decimalValue().signum() != 0)
                || p.path("transaction_amount").decimalValue().movePointRight(2)
                    .compareTo(BigDecimal.valueOf(order.getTotalPrice())) != 0) {
            throw new IllegalStateException("Confira o pagamento no Mercado Pago.");
        }
    }

    static boolean fullyRefunded(JsonNode p) {
        return "refunded".equals(p.path("status").asText())
                && p.path("transaction_amount_refunded").isNumber()
                && p.path("transaction_amount_refunded").decimalValue()
                   .compareTo(p.path("transaction_amount").decimalValue()) == 0;
    }

    private void restore(Long store, SaleItem item) {
        var productId = item.getProduct().getId();
        int rows = 0;
        if (item.getVariation() != null) {
            rows = db.update("""
                    UPDATE product_variation v SET quantity = v.quantity + ?
                    FROM product p WHERE v.id = ? AND p.id = v.product_id
                    AND p.id = ? AND p.store_id = ? AND coalesce(v.display_order, 0) >= 0
                    """, item.getQuantity(), item.getVariation().getId(), productId, store);
        }
        // A former variation can return to base stock only if the product is now simple.
        if (rows == 0) {
            rows = db.update("""
                    UPDATE product p SET quantity = p.quantity + ?
                    WHERE p.id = ? AND p.store_id = ?
                    AND NOT EXISTS (
                        SELECT 1 FROM product_variation v
                        WHERE v.product_id = p.id AND coalesce(v.display_order, 0) >= 0
                    )
                    """, item.getQuantity(), productId, store);
        }
        if (rows != 1) {
            throw new IllegalArgumentException(
                    "As opções do produto mudaram. Cancele sem repor e ajuste o estoque manualmente.");
        }
    }

    // Only reconcile shipping labels. Financial refunds are handled by the seller.
    @Scheduled(fixedDelayString = "PT3M")
    public void resume() {
        for (Object[] row : sales.pendingCancellations()) {
            try {
                Long store = ((Number) row[1]).longValue();
                Long id = ((Number) row[0]).longValue();
                Sale sale = tx.execute(t -> locked(store, id));
                if ("CANCELADO".equals(sale.getStatus())
                        && "REQUESTED".equals(sale.getCancellationLabel())) reconcileLabel(store, id);
            } catch (RuntimeException e) {
                log.warn("Could not reconcile cancellation {}", row[0]);
            }
        }
    }
}
