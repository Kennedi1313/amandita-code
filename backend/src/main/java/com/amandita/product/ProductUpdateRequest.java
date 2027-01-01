package com.amandita.product;

import java.util.List;


public record ProductUpdateRequest(
        String name,
        String description,
        String originalPrice,
        String price,
        Integer quantity,
        String category,
        Integer promo,
        List<String> imagesToDelete,
        List<String> imageOrder,
        List<ProductVariationDTO> variations,
        java.math.BigDecimal weightKg,
        Integer widthCm,
        Integer heightCm,
        Integer lengthCm
) { }
