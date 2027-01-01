package com.amandita.store;

import com.amandita.Sale.SaleItemRequest;
import com.amandita.product.Product;
import com.amandita.product.ProductDao;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ShippingQuotePrivacyTest {
    @Test
    void missingPackageMeasurementsNeverReachTheBuyer() {
        StoreDao stores = mock(StoreDao.class);
        ProductDao products = mock(ProductDao.class);
        Store store = new Store();
        store.setPlan(StorePlan.COMPLETE);
        store.setMelhorEnvioEnabled(true);
        store.setMelhorEnvioAccessToken("test");
        store.setMelhorEnvioOriginAddress(new PickupAddress(
                "01001000", "Rua", "1", "Centro", "São Paulo", "SP", null));
        when(stores.findById(1L)).thenReturn(Optional.of(store));

        Product product = new Product();
        product.setName("Caixa de brigadeiros");
        product.setPublished(true);
        product.setPrice(1000);
        product.setQuantity(2);
        when(products.selectProductByIdAndStore(2, 1L)).thenReturn(Optional.of(product));

        var controller = new MelhorEnvioOauthController(stores, null, "", "", "", "",
                "sandbox", "test", null, products);
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getAttribute("storeId")).thenReturn(1L);

        var response = controller.quote(request, new MelhorEnvioQuoteRequest(
                "01001000", List.of(new SaleItemRequest(2, 1))));
        assertThat(response.getStatusCode().value()).isEqualTo(503);
        assertThat(response.getBody()).contains("SHIPPING_UNAVAILABLE")
                .doesNotContain("brigadeiros", "peso", "dimensões");
    }
}
