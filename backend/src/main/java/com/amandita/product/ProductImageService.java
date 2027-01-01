package com.amandita.product;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.List;

@Service
public class ProductImageService {

    private final ProductImageDao productImageDao;
    private final String publicApiUrl;

    public ProductImageService(ProductImageDao productImageDao,
                               @Value("${APP_PUBLIC_API_URL:http://localhost:8080}") String publicApiUrl) {
        this.productImageDao = productImageDao;
        this.publicApiUrl = publicApiUrl;
    }

    public void reorder(Integer productId, List<String> imageIds) {
        productImageDao.reorder(productId, imageIds);
    }

    public List<ProductImageDTO> getImageUrlsByProductId(Integer productId, String storeDomain) {
        return productImageDao.getImageIdsByProductId(productId).stream()
                .map(id -> new ProductImageDTO(id, UriComponentsBuilder.fromUriString(publicApiUrl)
                        .path("/api/v1/products/{productId}/profile-image")
                        .queryParam("imageId", id)
                        .queryParam("storeDomain", storeDomain)
                        .buildAndExpand(productId)
                        .encode()
                        .toUriString()))
                .toList();
    }
}
