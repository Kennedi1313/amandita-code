package com.amandita.product;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Objects;
import java.util.function.Function;

@Service
public class ProductDTOMapper implements Function<Product, ProductDTO> {

    @Override
    public ProductDTO apply(Product product) {
        List<String> imagesIds = product.getImages()
                .stream()
                .sorted(java.util.Comparator.comparing(ProductImage::getId))
                .map(ProductImage::getImageId)
                .toList();

        List<ProductVariation> activeVariations = product.getVariations() == null
                ? List.of()
                : product.getVariations().stream().filter(variation -> !variation.isArchived()).toList();

        List<ProductVariationDTO> variationDTOs = product.getVariations() != null
                ? activeVariations.stream()
                .map(this::toProductVariationDTO)
                .toList()
                : List.of();

        Integer visibleQuantity = variationDTOs.isEmpty()
                ? (product.getQuantity() == null ? 0 : product.getQuantity())
                : activeVariations.stream()
                .map(ProductVariation::getQuantity)
                .filter(Objects::nonNull)
                .mapToInt(Integer::intValue)
                .sum();

        return new ProductDTO(
                product.getId(),
                product.getName(),
                product.getDescription(),
                product.getOriginalPrice(),
                formatPrice(product.getPrice()),
                visibleQuantity,
                product.getCategory(),
                product.getprofileImageId(),
                product.getPromo(),
                product.isPublished(),
                imagesIds,
                variationDTOs,
                product.getWeightKg(),
                product.getWidthCm(),
                product.getHeightCm(),
                product.getLengthCm()
        );
    }

    public ProductVariationDTO toProductVariationDTO(ProductVariation variation) {
        return new ProductVariationDTO(
                variation.getId(),
                variation.getOptions(),
                variation.getSku(),
                formatPrice(variation.getPrice()),
                variation.getQuantity().toString(),
                variation.getPromo()
        );
    }

    private String formatPrice(Integer priceInCents) {
        if (priceInCents == null || priceInCents == 0) return "0,00";

        int reais = priceInCents / 100;
        int centavos = priceInCents % 100;

        return String.format("%d,%02d", reais, centavos);
    }


}
