package com.amandita.Sale;

import com.amandita.customer.Customer;
import com.amandita.product.ProductReviewRequest;
import com.amandita.product.ProductReviewService;
import java.util.List;
import org.springframework.security.access.AccessDeniedException;
import org.apache.commons.lang3.StringUtils;
import jakarta.transaction.Transactional;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

@RestController
@RequestMapping("/api/v1/payment/mercadopago")
public class MercadoPagoPaymentController {
    private static final Logger LOGGER = LoggerFactory.getLogger(MercadoPagoPaymentController.class);

    private final MercadoPagoCheckoutService checkoutService;
    private final MercadoPagoWebhookService webhookService;
    private final SaleDao saleDao;
    private final ProductReviewService reviews;

    public MercadoPagoPaymentController(MercadoPagoCheckoutService checkoutService,
                                       MercadoPagoWebhookService webhookService, SaleDao saleDao,
                                       ProductReviewService reviews) {
        this.reviews = reviews;
        this.checkoutService = checkoutService;
        this.webhookService = webhookService;
        this.saleDao = saleDao;
    }

    @PostMapping("/checkout")
    public ResponseEntity<?> createCheckout(@RequestBody MercadoPagoCheckoutRequest checkoutRequest,
                                            HttpServletRequest request, Authentication authentication) {
        Long storeId = (Long) request.getAttribute("storeId");
        try {
            return ResponseEntity.ok(checkoutService.createCheckout(
                    checkoutRequest, storeId, checkoutEmail(authentication)));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        } catch (IllegalStateException e) {
            LOGGER.warn("Could not start Mercado Pago checkout for store {}: {}", storeId, e.getMessage());
            return ResponseEntity.status(HttpStatus.CONFLICT).body(e.getMessage());
        } catch (Exception e) {
            LOGGER.error("Unexpected error starting Mercado Pago checkout for store {}", storeId, e);
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body("Não foi possível iniciar o Checkout Pro.");
        }
    }

    @PostMapping("/webhook")
    public ResponseEntity<Void> webhook(@RequestParam(name = "store_id") Long storeId,
                                        @RequestParam(name = "data.id", required = false) String dataId,
                                        @RequestHeader(name = "x-request-id", required = false) String requestId,
                                        @RequestHeader(name = "x-signature", required = false) String signature,
                                        @RequestBody String payload) {
        try {
            webhookService.processPaymentNotification(storeId, dataId, requestId, signature, payload);
            return ResponseEntity.ok().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }

    @PostMapping("/reconcile-pending")
    public ResponseEntity<MercadoPagoWebhookService.ReconciliationResult> reconcilePendingSales(
            HttpServletRequest request) {
        Long storeId = (Long) request.getAttribute("storeId");
        try {
            return ResponseEntity.ok(webhookService.reconcilePendingSales(storeId));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().build();
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY).build();
        }
    }

    @GetMapping("/sale/{saleId}")
    public ResponseEntity<?> saleStatus(@PathVariable Long saleId, HttpServletRequest request,
                                        Authentication authentication) {
        Long storeId = (Long) request.getAttribute("storeId");
        if (storeId == null) return ResponseEntity.badRequest().body("Loja não identificada.");
        String email = authenticatedEmail(authentication);
        return saleDao.findByIdAndStoreId(saleId, storeId)
                .filter(sale -> sale.getCustomer() != null && StringUtils.equalsIgnoreCase(email, sale.getCustomer().getEmail()))
                .<ResponseEntity<?>>map(sale -> ResponseEntity.ok(statusOf(sale)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @Transactional
    @GetMapping("/guest-sale/{saleId}")
    public ResponseEntity<?> guestSaleStatus(@PathVariable Long saleId,
                                             @RequestParam String token,
                                             HttpServletRequest request) {
        Long storeId = (Long) request.getAttribute("storeId");
        if (storeId == null || StringUtils.isBlank(token)) {
            return ResponseEntity.notFound().build();
        }
        return saleDao.findByIdAndStoreId(saleId, storeId)
                .filter(sale -> sale.getGuestAccessTokenHash() != null
                        && tokenMatches(sale.getGuestAccessTokenHash(), token))
                .<ResponseEntity<?>>map(sale -> ResponseEntity.ok(
                        statusOf(sale)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @Transactional
    @PostMapping("/sale/{saleId}/receipt")
    public ResponseEntity<?> confirmReceipt(@PathVariable Long saleId, HttpServletRequest request,
                                            Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()
                || !(authentication.getPrincipal() instanceof Customer customer) || customer.getId() == null) {
            return ResponseEntity.notFound().build();
        }
        return receive(saleId, request, sale -> sale.getGuestAccessTokenHash() == null
                && sale.getCustomer() != null && customer.getId().equals(sale.getCustomer().getId()));
    }

    public record GuestReceipt(String token) {}

    @Transactional
    @PostMapping("/guest-sale/{saleId}/receipt")
    public ResponseEntity<?> confirmGuestReceipt(@PathVariable Long saleId, HttpServletRequest request,
                                                 @RequestBody GuestReceipt receipt) {
        if (receipt == null || StringUtils.isBlank(receipt.token())) return ResponseEntity.notFound().build();
        return receive(saleId, request, sale -> sale.getGuestAccessTokenHash() != null
                && tokenMatches(sale.getGuestAccessTokenHash(), receipt.token()));
    }

    public record GuestReview(String token, Long saleItemId, Integer rating, String comment) {}

    @Transactional
    @PostMapping("/guest-sale/{saleId}/reviews")
    public ResponseEntity<?> reviewGuestItem(@PathVariable Long saleId, HttpServletRequest request,
                                              @RequestBody GuestReview body) {
        Long storeId = (Long) request.getAttribute("storeId");
        if (storeId == null || StringUtils.isBlank(body.token())) return ResponseEntity.notFound().build();
        Sale sale = saleDao.findByIdForUpdate(saleId)
                .filter(order -> storeId.equals(order.getStore().getId()))
                .filter(order -> order.getGuestAccessTokenHash() != null
                        && tokenMatches(order.getGuestAccessTokenHash(), body.token()))
                .orElse(null);
        if (sale == null) return ResponseEntity.notFound().build();
        try {
            var review = new ProductReviewRequest(body.saleItemId(), body.rating(), null, body.comment());
            return ResponseEntity.ok(reviews.createGuest(sale, review));
        } catch (AccessDeniedException e) {
            return ResponseEntity.notFound().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(e.getMessage());
        }
    }

    private ResponseEntity<?> receive(Long saleId, HttpServletRequest request,
                                      java.util.function.Predicate<Sale> ownsOrder) {
        Long storeId = (Long) request.getAttribute("storeId");
        if (storeId == null) return ResponseEntity.notFound().build();
        Sale sale = saleDao.findByIdForUpdate(saleId)
                .filter(order -> storeId.equals(order.getStore().getId()))
                .filter(ownsOrder).orElse(null);
        if (sale == null) return ResponseEntity.notFound().build();
        if ("ENTREGUE".equals(sale.getStatus())) return ResponseEntity.ok(statusOf(sale));
        if (!"ENVIADO".equals(sale.getStatus())) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body("Aguarde a loja liberar o pedido.");
        }
        sale.setStatus("ENTREGUE");
        saleDao.insertSale(sale);
        return ResponseEntity.ok(statusOf(sale));
    }

    private MercadoPagoSaleStatus statusOf(Sale sale) {
        boolean delivered = "ENTREGUE".equals(sale.getStatus());
        String trackingCode = delivered || "ENVIADO".equals(sale.getStatus())
                ? StringUtils.firstNonBlank(sale.getMelhorEnvioTrackingCode(), sale.getExternalTrackingCode())
                : null;
        List<ReviewItem> items = List.of();
        if (delivered && sale.getGuestAccessTokenHash() != null && sale.getSaleItems() != null) {
            items = sale.getSaleItems().stream()
                    .map(item -> new ReviewItem(item.getId(), item.getProduct().getName(),
                            reviews.alreadyReviewed(item.getId())))
                    .toList();
        }
        return new MercadoPagoSaleStatus(sale.getId(), sale.getStatus(), sale.getShippingMethod(),
                trackingCode, "sandbox".equalsIgnoreCase(sale.getMelhorEnvioOperationEnvironment()), items,
                "REFUNDED".equals(sale.getCancellationRefund()),
                "REQUESTED".equals(sale.getCancellationRefund()),
                sale.wasCancellationDeclined());
    }

    static boolean tokenMatches(String savedHash, String token) {
        try {
            String receivedHash = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.UTF_8)));
            return MessageDigest.isEqual(
                    savedHash.getBytes(StandardCharsets.US_ASCII),
                    receivedHash.getBytes(StandardCharsets.US_ASCII));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("Não foi possível validar o acesso ao pedido.", exception);
        }
    }

    private String checkoutEmail(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken) {
            return null;
        }
        if (authentication.getPrincipal() instanceof Customer customer) {
            return customer.getEmail();
        }
        throw new IllegalArgumentException("A sessão autenticada não corresponde a um cliente.");
    }

    private String authenticatedEmail(Authentication authentication) {
        if (authentication != null && authentication.getPrincipal() instanceof Customer customer) return customer.getEmail();
        throw new IllegalArgumentException("Cliente autenticado não identificado.");
    }

    public record ReviewItem(Long saleItemId, String productName, boolean reviewed) {}

    public record MercadoPagoSaleStatus(Long saleId, String status, String shippingMethod,
                                        String trackingCode, boolean sandboxTracking, List<ReviewItem> items,
                                        boolean refunded, boolean cancellationRequested,
                                        boolean cancellationDeclined) {}

}
