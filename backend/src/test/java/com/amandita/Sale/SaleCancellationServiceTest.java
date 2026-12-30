package com.amandita.Sale;

import com.amandita.product.Product;
import com.amandita.product.ProductVariation;
import com.amandita.store.MelhorEnvioShipmentService;
import com.amandita.store.MercadoPagoOAuthService;
import com.amandita.store.Store;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static com.amandita.Sale.SaleCancellationService.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class SaleCancellationServiceTest {
    private final SaleRepository sales = mock(SaleRepository.class);
    private final MercadoPagoOAuthService payments = mock(MercadoPagoOAuthService.class);
    private final MelhorEnvioShipmentService shipping = mock(MelhorEnvioShipmentService.class);
    private final JdbcTemplate db = mock(JdbcTemplate.class);
    private final TransactionTemplate tx = new TransactionTemplate(mock(PlatformTransactionManager.class));
    private final SaleCancellationService service = new SaleCancellationService(sales, payments, shipping, tx, db, true);
    private final Sale order = new Sale();
    private static final String PATH = "/v1/payments/123";

    @BeforeEach
    void setup() {
        Store store = new Store();
        store.setId(3L);
        order.setStore(store);
        order.setId(5L);
        order.setStatus("APROVADO");
        order.setPaymentMethod("MERCADO_PAGO");
        order.setPaymentId("123");
        order.setTotalPrice(4266d);
        order.setStockDecremented(true);
        Product product = new Product();
        product.setId(8);
        ProductVariation variation = new ProductVariation();
        variation.setId(11);
        SaleItem item = new SaleItem();
        item.setProduct(product);
        item.setVariation(variation);
        item.setQuantity(2);
        item.setSale(order);
        order.setSaleItems(List.of(item));
        when(shipping.orderLock(5L)).thenReturn(new Object());
        when(sales.findByIdForUpdate(5L)).thenReturn(Optional.of(order));
    }

    private ObjectNode payment(boolean refunded) {
        return JsonNodeFactory.instance.objectNode()
                .put("id", 123)
                .put("external_reference", "5")
                .put("currency_id", "BRL")
                .put("live_mode", false)
                .put("transaction_amount", new BigDecimal("42.66"))
                .put("transaction_amount_refunded", new BigDecimal(refunded ? "42.66" : "0.00"))
                .put("status", refunded ? "refunded" : "approved");
    }

    @Test
    void eligibilityRequiresPaymentStockAndUnshippedOrder() {
        for (String state : List.of("PENDENTE", "RECUSADO", "CANCELADO", "ENVIADO", "ENTREGUE")) {
            order.setStatus(state);
            assertThrows(IllegalArgumentException.class, () -> requireEligible(order));
        }
        order.setStatus("PREPARANDO");
        assertDoesNotThrow(() -> requireEligible(order));
        order.setStockDecremented(false);
        assertThrows(IllegalArgumentException.class, () -> requireEligible(order));
        order.setStockDecremented(true);
        order.setMelhorEnvioOperationStatus("CHECKOUT_PENDING");
        assertThrows(IllegalArgumentException.class, () -> requireEligible(order));
    }

    @Test
    void wrongStoreCannotStartCancellation() {
        assertThrows(IllegalArgumentException.class, () -> service.cancel(10L, 5L, true));
        assertEquals("APROVADO", order.getStatus());
        verifyNoInteractions(payments, db);
        verify(shipping, never()).cancelUnposted(any(), anyBoolean());
    }

    @Test
    void verifiesAmountCurrencyEnvironmentAndOwnership() {
        verifyPayment(order, payment(false), true);
        verifyPayment(order, payment(true), true);
        for (ObjectNode invalid : List.of(
                payment(false).put("id", 999),
                payment(false).put("external_reference", "6"),
                payment(false).put("live_mode", true),
                payment(false).put("currency_id", "USD"),
                payment(false).put("transaction_amount", 12),
                payment(false).put("transaction_amount_refunded", 1),
                payment(false).put("status", "rejected"))) {
            assertThrows(IllegalStateException.class, () -> verifyPayment(order, invalid, true));
        }
        assertThrows(IllegalStateException.class, () -> verifyPayment(order, payment(false), false));
    }

    @Test
    void onlyFullRefundIncludingShippingCounts() {
        assertFalse(fullyRefunded(payment(false)));
        assertFalse(fullyRefunded(payment(true).put("transaction_amount_refunded", 12)));
        assertFalse(fullyRefunded(payment(true).putNull("transaction_amount_refunded")));
        assertTrue(fullyRefunded(payment(true)));
    }

    @Test
    void repeatedCancellationRefundsOnceAndRestoresOnlyPurchasedVariation() {
        when(payments.requestMerchantApi(3L, PATH, "GET", null, null))
                .thenReturn(payment(false), payment(true));
        when(db.update(contains("UPDATE product_variation"), eq(2), eq(11), eq(8), eq(3L))).thenReturn(1);
        var result = service.cancel(3L, 5L, true);
        assertEquals("CANCELADO", result.status());
        assertEquals("REFUNDED", result.refund());
        assertEquals(result, service.cancel(3L, 5L, false));
        verify(payments).requestMerchantApi(eq(3L), eq(PATH + "/refunds"), eq("POST"),
                any(), eq("kizi-full-123"));
        verify(db).update(contains("UPDATE product_variation"), eq(2), eq(11), eq(8), eq(3L));
        verifyNoMoreInteractions(db);
        verify(shipping, never()).cancelUnposted(any(), anyBoolean());
        assertFalse(order.isStockDecremented());
    }

    @Test
    void labelIsCancelledOnlyOnceAcrossRefundTimeoutAndRecovery() {
        order.setStatus("PREPARANDO");
        order.setMelhorEnvioShipmentId("demo-label");
        when(shipping.cancelUnposted(order, false)).thenReturn("REQUESTED");
        when(shipping.cancelUnposted(order, true)).thenReturn("CANCELED");
        when(payments.requestMerchantApi(3L, PATH, "GET", null, null))
                .thenReturn(payment(false), payment(true));
        when(payments.requestMerchantApi(eq(3L), eq(PATH + "/refunds"), eq("POST"), any(), anyString()))
                .thenThrow(new IllegalStateException("timeout"));
        assertEquals("CANCELANDO", service.cancel(3L, 5L, false).status());
        assertEquals("CANCELADO", service.cancel(3L, 5L, true).status());
        assertEquals("CANCELED", service.cancel(3L, 5L, true).label());
        verify(shipping).cancelUnposted(order, false);
        verify(payments).requestMerchantApi(eq(3L), eq(PATH + "/refunds"), eq("POST"), any(), anyString());
        verifyNoInteractions(db);
    }

    @Test
    void missingRefundPaymentRequiresReviewWithoutRestocking() {
        when(payments.requestMerchantApi(3L, PATH, "GET", null, null))
                .thenReturn(payment(false));
        var missing = new com.amandita.store.MercadoPagoOAuthService.MercadoPagoApiException(
                404, "{\"cause\":[{\"code\":2000}]}");
        when(payments.requestMerchantApi(eq(3L), eq(PATH + "/refunds"), eq("POST"),
                isNull(), anyString())).thenThrow(missing);
        when(payments.requestMerchantApi(3L, PATH + "/refunds", "GET", null, null))
                .thenThrow(missing);

        var result = service.cancel(3L, 5L, true);
        assertEquals("CANCELANDO", result.status());
        assertEquals("REVIEW", result.refund());
        assertTrue(order.isStockDecremented());
        verifyNoInteractions(db);
    }

    @Test
    void manualRequestAndCancellationRestoreStockOnlyOnceWithoutPaymentCalls() {
        service.requestManual(3L, 5L, sale -> true);
        assertEquals("REQUESTED", order.getCancellationRefund());
        assertEquals("APROVADO", order.getStatus());
        when(db.update(contains("UPDATE product_variation"), eq(2), eq(11), eq(8), eq(3L))).thenReturn(1);

        var result = service.cancelManually(3L, 5L, true);
        assertEquals("CANCELADO", result.status());
        assertEquals("MANUAL", result.refund());
        assertEquals(result, service.cancelManually(3L, 5L, true));
        verify(db).update(contains("UPDATE product_variation"), eq(2), eq(11), eq(8), eq(3L));
        verifyNoMoreInteractions(db);
        verifyNoInteractions(payments);
    }

    @Test
    void manualRequestRequiresOwnershipAndUnshippedOrder() {
        assertThrows(IllegalArgumentException.class, () -> service.requestManual(3L, 5L, sale -> false));
        order.setStatus("ENVIADO");
        assertThrows(IllegalArgumentException.class, () -> service.requestManual(3L, 5L, sale -> true));
        assertThrows(IllegalArgumentException.class, () -> service.cancelManually(3L, 5L, true));
        verifyNoInteractions(payments, db);
    }

    @Test
    void manualRequestCanBeDismissedWithoutChangingStock() {
        service.requestManual(3L, 5L, sale -> true);
        service.dismissRequest(3L, 5L);
        assertNull(order.getCancellationRefund());
        assertTrue(order.isStockDecremented());
        verifyNoInteractions(payments, db);
    }
}
