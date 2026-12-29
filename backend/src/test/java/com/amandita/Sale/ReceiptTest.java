package com.amandita.Sale;

import com.amandita.customer.Customer;
import com.amandita.exception.RequestValidationException;
import com.amandita.product.ProductService;
import com.amandita.product.Product;
import com.amandita.product.ProductReview;
import com.amandita.product.ProductReviewRepository;
import com.amandita.product.ProductReviewService;
import com.amandita.product.ProductReviewResponse;
import com.amandita.store.StoreDao;
import com.amandita.store.Store;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ReceiptTest {
    final SaleDao dao = mock(SaleDao.class);
    final ProductReviewRepository reviews = mock(ProductReviewRepository.class);
    final StoreDao stores = mock(StoreDao.class);
    final MercadoPagoPaymentController controller = new MercadoPagoPaymentController(null, null, dao,
            new ProductReviewService(reviews, null, stores));
    final MockHttpServletRequest request = new MockHttpServletRequest();
    final Sale sale = new Sale();
    final Customer buyer = new Customer();

    @BeforeEach
    void setup() {
        Store store = new Store();
        store.setId(3L);
        request.setAttribute("storeId", 3L);
        buyer.setId(4);
        sale.setStore(store);
        sale.setCustomer(buyer);
        sale.setStatus("ENVIADO");
        when(dao.findByIdForUpdate(1L)).thenReturn(Optional.of(sale));
    }

    int receive(Customer customer) {
        var auth = new UsernamePasswordAuthenticationToken(customer, null, List.of());
        return controller.confirmReceipt(1L, request, auth).getStatusCode().value();
    }

    @Test
    void onlyOwnerInOriginalShopCanReceiveOnce() {
        Customer other = new Customer();
        other.setId(5);
        assertEquals(404, receive(other));
        request.setAttribute("storeId", 2L);
        assertEquals(404, receive(buyer));
        request.setAttribute("storeId", 3L);
        assertEquals(200, receive(buyer));
        assertEquals(200, receive(buyer));
        assertEquals("ENTREGUE", sale.getStatus());
        verify(dao).insertSale(sale);
    }

    @Test
    void cannotReceiveBeforeDispatchOrAfterCancellation() {
        for (String status : List.of("PENDENTE", "APROVADO", "PREPARANDO", "CANCELADO", "RECUSADO")) {
            sale.setStatus(status);
            assertEquals(409, receive(buyer));
            assertEquals(status, sale.getStatus());
        }
        verify(dao, never()).insertSale(any());
    }

    @Test
    void guestRequiresPrivateLink() throws Exception {
        String hash = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest("private".getBytes(StandardCharsets.UTF_8)));
        sale.setGuestAccessTokenHash(hash);
        assertEquals(404, receive(buyer));
        for (String token : List.of("", "other", hash)) {
            var body = new MercadoPagoPaymentController.GuestReceipt(token);
            assertEquals(404, controller.confirmGuestReceipt(1L, request, body).getStatusCode().value());
        }
        var body = new MercadoPagoPaymentController.GuestReceipt("private");
        assertEquals(200, controller.confirmGuestReceipt(1L, request, body).getStatusCode().value());
        assertEquals("ENTREGUE", sale.getStatus());
    }

    @Test
    void sellerCannotReceiveOrUndoReceipt() {
        ProductService products = new ProductService(null, dao, null, null, null, null, null, null);
        assertThrows(RequestValidationException.class, () -> products.updateSaleStatus(1L, "ENTREGUE", 3L));
        products.updateSaleStatus(1L, "ENVIADO", "AB123", 3L);
        assertEquals("AB123", sale.getExternalTrackingCode());
        assertEquals(200, receive(buyer));
        assertThrows(RequestValidationException.class, () -> products.updateSaleStatus(1L, "ENVIADO", 3L));
        assertEquals("ENTREGUE", sale.getStatus());
    }

    @Test
    void guestTracksAndReviewsOnlyDeliveredItemWithValidLink() throws Exception {
        sale.setGuestAccessTokenHash(HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest("private".getBytes(StandardCharsets.UTF_8))));
        sale.setMelhorEnvioTrackingCode("PAC123");
        Product product = new Product();
        product.setName("Caixa");
        SaleItem item = new SaleItem();
        item.setId(9L);
        item.setProduct(product);
        item.setSale(sale);
        sale.setSaleItems(List.of(item));
        when(dao.findByIdAndStoreId(1L, 3L)).thenReturn(Optional.of(sale));
        when(stores.findById(3L)).thenReturn(Optional.of(sale.getStore()));
        when(reviews.save(any(ProductReview.class))).thenAnswer(call -> call.getArgument(0));

        sale.setMelhorEnvioOperationEnvironment("production");
        assertFalse(guestStatus().sandboxTracking());
        sale.setMelhorEnvioOperationEnvironment("sandbox");
        var sent = guestStatus();
        assertTrue(sent.sandboxTracking());
        assertEquals("PAC123", sent.trackingCode());
        assertTrue(sent.items().isEmpty());
        var valid = new MercadoPagoPaymentController.GuestReview("private", 9L, 5, "Ótimo");
        assertEquals(409, controller.reviewGuestItem(1L, request, valid).getStatusCode().value());
        sale.setStatus("ENTREGUE");
        request.setAttribute("storeId", 2L);
        assertEquals(404, controller.reviewGuestItem(1L, request, valid).getStatusCode().value());
        request.setAttribute("storeId", 3L);
        for (var invalid : List.of(
                new MercadoPagoPaymentController.GuestReview("wrong", 9L, 5, ""),
                new MercadoPagoPaymentController.GuestReview("private", 8L, 5, ""))) {
            assertEquals(404, controller.reviewGuestItem(1L, request, invalid).getStatusCode().value());
        }
        var badRating = new MercadoPagoPaymentController.GuestReview("private", 9L, 6, "");
        assertEquals(400, controller.reviewGuestItem(1L, request, badRating).getStatusCode().value());
        assertFalse(guestStatus().items().get(0).reviewed());
        var response = controller.reviewGuestItem(1L, request, valid);
        assertEquals(200, response.getStatusCode().value());
        assertEquals("Cliente verificado", ((ProductReviewResponse) response.getBody()).reviewerName());
        when(reviews.existsBySaleItemId(9L)).thenReturn(true);
        assertTrue(guestStatus().items().get(0).reviewed());
        assertEquals(409, controller.reviewGuestItem(1L, request, valid).getStatusCode().value());
        verify(reviews).save(any(ProductReview.class));
    }

    private MercadoPagoPaymentController.MercadoPagoSaleStatus guestStatus() {
        return (MercadoPagoPaymentController.MercadoPagoSaleStatus)
                controller.guestSaleStatus(1L, "private", request).getBody();
    }
}
