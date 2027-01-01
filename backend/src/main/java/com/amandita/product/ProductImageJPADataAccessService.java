package com.amandita.product;

import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class ProductImageJPADataAccessService implements ProductImageDao {
    private final ProductImageRepository productImageRepository;

    public ProductImageJPADataAccessService(ProductImageRepository productImageRepository) {
        this.productImageRepository = productImageRepository;
    }

    @Override
    public void reorder(Integer productId, List<String> imageIds) {
        List<ProductImage> rows = productImageRepository.findByProductIdOrderByIdAsc(productId);
        for (int i = 0; i < rows.size(); i++) {
            rows.get(i).setImageId(imageIds.get(i));
        }
        productImageRepository.saveAll(rows);
    }

    public List<String> getImageIdsByProductId(Integer productId) {
        return productImageRepository.findImageIdsByProductId(productId);
    }
}
