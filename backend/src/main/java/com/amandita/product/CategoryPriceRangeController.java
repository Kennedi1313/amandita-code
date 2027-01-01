package com.amandita.product;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/products/by-category")
public class CategoryPriceRangeController {
    private final ProductService products;
    private final ProductRepository repository;

    public CategoryPriceRangeController(ProductService products, ProductRepository repository) {
        this.products = products;
        this.repository = repository;
    }

    @GetMapping("/price-range")
    public ProductRepository.PriceRange range(@RequestAttribute Long storeId,
                                             @RequestParam String category) {
        return repository.publishedCategoryPriceRange(storeId, products.getCategorySlugs(category, storeId));
    }
}
