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

    @Test
    void coverUpdateDoesNotDiscardPendingVariationRemovals() {
        Store store = new Store();
        store.setDomain("variation-save.example");
        entityManager.persist(store);
        Product shirt = product(store, 2500, 0);
        for (String size : List.of("P", "M", "G")) {
            variation(shirt, 2500, 0);
            shirt.getVariations().stream()
                    .filter(item -> item.getOptions() == null)
                    .forEach(item -> item.setOptions(java.util.Map.of("opcao", size)));
        }
        entityManager.flush();
        entityManager.clear();

        Product edited = repository.findById(shirt.getId()).orElseThrow();
        edited.getVariations().removeIf(item -> !"G".equals(item.getOptions().get("opcao")));
        repository.save(edited);
        repository.updateProfileImageId(null, shirt.getId());
        entityManager.clear();

        assertThat(repository.findById(shirt.getId()).orElseThrow().getVariations())
                .extracting(item -> item.getOptions().get("opcao"))
                .containsExactly("G");
    }

    @Test
    void sortsByCardPriceBeforePagination() {
        Store store = new Store();
        store.setDomain("sort.example");
        entityManager.persist(store);
        Product five = product(store, 10000, 95);
        Product fifty = product(store, 100, 0);
        variation(fifty, 10000, 50);
        variation(fifty, 200, 0);
        fifty.getVariations().stream().filter(v -> v.getPrice() == 200)
                .forEach(v -> v.setQuantity(0));
        entityManager.flush();
        var dao = new ProductJPADataAccessService(repository);
        for (String sort : List.of("price_asc", "price_desc")) {
            var first = dao.findProductsByCategoriesByStore(List.of("teste"), 0, 1,
                    store.getId(), true, false, false, null, null, sort);
            assertThat(first.getTotalElements()).isEqualTo(2);
            assertThat(first.getContent()).containsExactly(sort.equals("price_asc") ? five : fifty);
        }
    }

    @Test
    void sliderAndFilterUseDiscountedPricesAndExcludeArchivedVariants() {
        Store store = new Store();
        store.setDomain("slider.example");
        entityManager.persist(store);
        Product simple = product(store, 1005, 10);
        Product variable = product(store, 1, 0);
        variation(variable, 8700, 12);
        variation(variable, 10000, 8);
        variation(variable, 20000, 0);
        for (ProductVariation row : variable.getVariations()) {
            if (row.getPrice() == 20000) row.setDisplayOrder(-1);
            if (row.getPrice() == 10000) row.setQuantity(0);
        }
        entityManager.flush();

        var range = repository.publishedCategoryPriceRange(store.getId(), List.of("teste"));
        assertThat(range.getMinPrice()).isEqualTo(905L);
        assertThat(range.getMaxPrice()).isEqualTo(7656L);
        assertThat(matches(store, 905, 905)).containsExactly(simple);
        assertThat(matches(store, 7656, 7656)).containsExactly(variable);
        assertThat(matches(store, 8700, 8700)).isEmpty();
        assertThat(matches(store, 9200, 9200)).isEmpty();
        assertThat(matches(store, 9201, null)).isEmpty();
    }

    @Test
    void soldOutVariationsDoNotSetBoundsOrMatchPriceFilters() {
        Store store = new Store();
        store.setDomain("sold-out.example");
        entityManager.persist(store);
        Product soldOut = product(store, 500, 0);
        variation(soldOut, 100, 0);
        variation(soldOut, 90000, 0);
        soldOut.getVariations().forEach(row -> row.setQuantity(0));
        Product available = product(store, 5000, 0);
        entityManager.flush();

        var range = repository.publishedCategoryPriceRange(store.getId(), List.of("teste"));
        assertThat(range.getMinPrice()).isEqualTo(5000L);
        assertThat(range.getMaxPrice()).isEqualTo(5000L);
        assertThat(matches(store, 0, 100000)).containsExactly(available);
        var dao = new ProductJPADataAccessService(repository);
        for (String sort : List.of("price_asc", "price_desc")) {
            var page = dao.findProductsByCategoriesByStore(List.of("teste"), 0, 8,
                    store.getId(), true, false, false, null, null, sort);
            assertThat(page.getContent()).containsExactly(available, soldOut);
        }
    }

    private List<Product> matches(Store store, Integer min, Integer max) {
        return repository.filterCategoryProducts(store.getId(), List.of("teste"),
                true, false, false, min, max, 0, PageRequest.of(0, 8)).getContent();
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
