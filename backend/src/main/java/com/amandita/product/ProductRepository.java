package com.amandita.product;

import jakarta.transaction.Transactional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

@Transactional
public interface ProductRepository extends JpaRepository<Product, Integer> {
    interface PriceRange {
        Long getMinPrice();
        Long getMaxPrice();
    }

    @Query(value = """
            SELECT min(price) AS "minPrice", max(price) AS "maxPrice" FROM (
                SELECT (cast(p.price as bigint) * (100 - coalesce(p.promo, 0)) + 50) / 100 AS price
                FROM product p
                WHERE p.store_id = :storeId AND p.category IN (:categories)
                  AND p.active = true AND p.published = true AND p.price IS NOT NULL
                  AND NOT EXISTS (SELECT 1 FROM product_variation v WHERE v.product_id = p.id AND coalesce(v.display_order, 0) >= 0)
                UNION ALL
                SELECT (cast(v.price as bigint) * (100 - coalesce(v.promo, 0)) + 50) / 100 AS price
                FROM product p JOIN product_variation v ON v.product_id = p.id
                WHERE p.store_id = :storeId AND p.category IN (:categories)
                  AND p.active = true AND p.published = true AND v.price > 0
                  AND v.quantity > 0 AND coalesce(v.display_order, 0) >= 0
            ) prices
            """, nativeQuery = true)
    PriceRange publishedCategoryPriceRange(@Param("storeId") Long storeId,
                                          @Param("categories") List<String> categories);

    boolean existsProductsById(Integer id);
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE Product p SET p.profileImageId = ?1 WHERE p.id = ?2")
    void updateProfileImageId(String profileImageId, Integer productId);
    @Query("select p from Product p JOIN p.store s WHERE s.id = ?1 AND p.active = true")
    Page<Product> findAllByStore(Long storeId, Pageable pageable);
    Page<Product> findByStoreIdAndActiveTrueAndPublishedTrue(Long storeId, Pageable pageable);
    Page<Product> findAllByActiveTrue(Pageable pageable);
    Optional<Product> findByIdAndStoreIdAndActiveTrue(Integer id, Long storeId);
    Optional<Product> findByIdAndStoreIdAndActiveTrueAndPublishedTrue(Integer id, Long storeId);
    Optional<Product> findByIdAndActiveTrue(Integer id);
    Optional<Product> findByIdAndStoreId(Integer id, Long storeId);
    Page<Product> findByStoreIdAndCategoryAndActiveTrue(Long storeId, String category, Pageable pageable);
    Page<Product> findByStoreIdAndCategoryAndActiveTrueAndPublishedTrue(Long storeId, String category, Pageable pageable);
    Page<Product> findByStoreIdAndCategoryInAndActiveTrue(Long storeId, List<String> categories, Pageable pageable);
    Page<Product> findByStoreIdAndCategoryInAndActiveTrueAndPublishedTrue(Long storeId, List<String> categories, Pageable pageable);
    // Positive integer cents: adding 50 before integer division rounds half up per unit.
    // Widen before multiplying so high prices cannot overflow a PostgreSQL integer.
    String CATEGORY_FILTER = """
            from Product p
            where p.store.id = :storeId and p.category in :categories and p.active = true
              and (:publishedOnly = false or p.published = true)
              and (
                (not exists (select a.id from ProductVariation a where a.product = p and coalesce(a.displayOrder, 0) >= 0)
                 and (:promoOnly = false or coalesce(p.promo, 0) > 0)
                 and (:inStockOnly = false or coalesce(p.quantity, 0) > 0)
                 and (cast(p.price as long) * (100 - coalesce(p.promo, 0)) + 50) / 100
                     between coalesce(:minPrice, 0) and coalesce(:maxPrice, 2147483647))
                or (:minPrice is null and :maxPrice is null and :promoOnly = false
                    and :inStockOnly = false)
                or exists (
                  select v.id from ProductVariation v
                  where v.product = p and coalesce(v.displayOrder, 0) >= 0
                    and (:promoOnly = false or coalesce(v.promo, 0) > 0)
                    and v.quantity > 0 and v.price > 0
                    and (cast(v.price as long) * (100 - coalesce(v.promo, 0)) + 50) / 100
                        between coalesce(:minPrice, 0) and coalesce(:maxPrice, 2147483647)
                )
              )
            """;

    // Keep sold-out products visible without a price filter, last in both price orders.
    @Query(value = "select p " + CATEGORY_FILTER + """
            order by case when :direction = 0 then 0L else :direction * coalesce(
                (select min((cast(v.price as long) * (100 - coalesce(v.promo, 0)) + 50) / 100)
                 from ProductVariation v where v.product = p and coalesce(v.displayOrder, 0) >= 0
                   and v.price > 0 and v.quantity > 0),
                case when not exists (
                    select a.id from ProductVariation a
                    where a.product = p and coalesce(a.displayOrder, 0) >= 0
                ) then (cast(p.price as long) * (100 - coalesce(p.promo, 0)) + 50) / 100 end
            ) end asc nulls last
            """, countQuery = "select count(p) " + CATEGORY_FILTER)
    Page<Product> filterCategoryProducts(@Param("storeId") Long storeId,
                                         @Param("categories") List<String> categories,
                                         @Param("publishedOnly") boolean publishedOnly,
                                         @Param("promoOnly") boolean promoOnly,
                                         @Param("inStockOnly") boolean inStockOnly,
                                         @Param("minPrice") Integer minPrice,
                                         @Param("maxPrice") Integer maxPrice,
                                         @Param("direction") int direction,
                                         Pageable pageable);
    boolean existsByStoreIdAndCategory(Long storeId, String category);
    Page<Product> findByCategoryAndActiveTrue(String category, Pageable pageable);
    Page<Product> findByCategoryAndNameContainingAndActiveTrue(String category, String name, Pageable pageable);
    Page<Product> findByStoreIdAndNameContainingIgnoreCaseAndActiveTrue(Long storeId, String name, Pageable pageable);
    Page<Product> findByStoreIdAndNameContainingIgnoreCaseAndActiveTrueAndPublishedTrue(Long storeId, String name, Pageable pageable);
    Page<Product> findByNameContainingIgnoreCaseAndActiveTrue(String name, Pageable pageable);
    long countByStoreIdAndActiveTrueAndPublishedTrue(Long storeId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE Product p SET p.published = false WHERE p.store.id = :storeId")
    void unpublishAllByStoreId(@Param("storeId") Long storeId);

    @Query("SELECT CASE WHEN COUNT(si) > 0 THEN true ELSE false END FROM SaleItem si WHERE si.variation.id = :variationId")
    boolean existsSaleItemByVariationId(@Param("variationId") Integer variationId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Transactional
    @Query(value = "INSERT INTO product_images (image_id, product_id) VALUES (?1, ?2)", nativeQuery = true)
    void addProductImage(String imageId, Integer productId);

    @Query("SELECT pi.imageId FROM ProductImage pi WHERE pi.product.id = :productId ORDER BY pi.id")
    List<String> findImageIdsByProductId(@Param("productId") Integer productId);

    @Modifying
    @Query("DELETE FROM ProductImage pi WHERE pi.product.id = :productId AND pi.imageId = :imageId")
    void deleteProductImage(@Param("productId") Integer productId, @Param("imageId") String imageId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE Product p SET p.category = :newCategory WHERE p.store.id = :storeId AND p.category = :oldCategory")
    void updateCategoryByStore(
            @Param("storeId") Long storeId,
            @Param("oldCategory") String oldCategory,
            @Param("newCategory") String newCategory
    );

}
