package com.amandita.Sale;

import com.amandita.customer.Customer;
import com.amandita.exception.RequestValidationException;
import com.amandita.product.ProductService;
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
    final MercadoPagoPaymentController controller = new MercadoPagoPaymentController(null, null, dao);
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
}
