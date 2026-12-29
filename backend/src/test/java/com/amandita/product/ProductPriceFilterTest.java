package com.amandita.product;

import com.amandita.store.Store;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest(properties = {"spring.flyway.enabled=false", "spring.jpa.hibernate.ddl-auto=create-drop"})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Testcontainers
@EnabledIfEnvironmentVariable(named = "RUN_POSTGRES_TESTS", matches = "true")
class ProductPriceFilterTest {
    @Container
    static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry properties) {
        properties.add("spring.datasource.url", postgres::getJdbcUrl);
        properties.add("spring.datasource.username", postgres::getUsername);
        properties.add("spring.datasource.password", postgres::getPassword);
    }

    @Autowired EntityManager entityManager;
    @Autowired ProductRepository repository;

    @Test
    void bothBoundsMustMatchOnePurchasablePriceAfterDiscount() {
        Store store = new Store();
        store.setDomain("price-filter.example");
        entityManager.persist(store);

        Product variants = product(store, 2500, 0);
        variation(variants, 500, 0);
        variation(variants, 10000, 20);
        Product discounted = product(store, 1005, 10);
        entityManager.flush();

        assertThat(matches(store, 1000, 5000)).isEmpty();
        assertThat(matches(store, 905, 905)).containsExactly(discounted);
        assertThat(matches(store, null, 500)).containsExactly(variants);
        assertThat(matches(store, 8000, null)).containsExactly(variants);
        assertThat(matches(store, 8001, null)).isEmpty();
        assertThat(matches(store, null, null)).containsExactlyInAnyOrder(variants, discounted);
    }

    private List<Product> matches(Store store, Integer min, Integer max) {
        return repository.filterCategoryProducts(store.getId(), List.of("teste"),
                true, false, false, min, max, PageRequest.of(0, 8)).getContent();
    }

    private Product product(Store store, int price, int promo) {
        Product product = new Product("Item", "Descrição", price, price, 1, "teste", null, promo);
        product.setStore(store);
        entityManager.persist(product);
        return product;
    }

    private void variation(Product product, int price, int promo) {
        ProductVariation variation = new ProductVariation();
        variation.setProduct(product);
        variation.setPrice(price);
        variation.setPromo(promo);
        variation.setQuantity(1);
        product.getVariations().add(variation);
        entityManager.persist(variation);
    }
}
