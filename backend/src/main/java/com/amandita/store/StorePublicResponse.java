package com.amandita.store;

import java.util.List;

public record StorePublicResponse(
        Long id,
        StorePlan plan,
        String name,
        String taxDocument,
        String domain,
        String logoUrl,
        String headerBackgroundColor,
        String bannerUrl,
        String bannerMobileUrl,
        String iconUrl,
        boolean asaasConfigured,
        boolean mercadoPagoConfigured,
        boolean mercadoPagoEnabled,
        String mercadoPagoPublicKey,
        boolean melhorEnvioConfigured,
        boolean melhorEnvioEnabled,
        String instagram,
        String whatsapp,
        Boolean pickupEnabled,
        PickupAddress pickupAddress,
        PickupAddress melhorEnvioOriginAddress,
        String melhorEnvioOriginZip,
        Boolean localDeliveryEnabled,
        Integer localDeliveryFee,
        Integer freeShippingMinAmount,
        String shippingOriginZip,
        String localDeliveryEta,
        List<DeliveryDistanceRange> deliveryDistanceRanges,
        List<CategoryPublicResponse> categories
) {
    public static StorePublicResponse fromEntity(Store store) {
        return fromEntity(store, store.getMercadoPagoPublicKey());
    }

    public static StorePublicResponse fromEntity(Store store, String mercadoPagoPublicKey) {
        return fromEntity(store, mercadoPagoPublicKey, Boolean.TRUE.equals(store.getPickupEnabled()), true);
    }

    public static StorePublicResponse fromEntityForAdmin(Store store, String mercadoPagoPublicKey) {
        return fromEntity(store, mercadoPagoPublicKey, true, false);
    }

    private static StorePublicResponse fromEntity(
            Store store,
            String mercadoPagoPublicKey,
            boolean includePickupAddress,
            boolean applyPlanLimits) {
        boolean completePlan = !applyPlanLimits || store.getPlan() == StorePlan.COMPLETE;
        return new StorePublicResponse(
                store.getId(),
                store.getPlan(),
                store.getName(),
                store.getTaxDocument(),
                store.getDomain(),
                store.getLogoUrl(),
                store.getHeaderBackgroundColor(),
                store.getBannerUrl(),
                store.getBannerMobileUrl(),
                store.getIconUrl(),
                completePlan && store.getAsaasWalletId() != null && !store.getAsaasWalletId().isBlank(),
                completePlan && store.getMpAccessToken() != null && !store.getMpAccessToken().isBlank()
                        && (!applyPlanLimits || store.isMercadoPagoEnabled()),
                completePlan && store.isMercadoPagoEnabled(),
                completePlan && (!applyPlanLimits || store.isMercadoPagoEnabled()) ? mercadoPagoPublicKey : null,
                completePlan && store.getMelhorEnvioAccessToken() != null && !store.getMelhorEnvioAccessToken().isBlank()
                        && (!applyPlanLimits || store.isMelhorEnvioEnabled()),
                completePlan && store.isMelhorEnvioEnabled(),
                store.getInstagram(),
                store.getWhatsapp(),
                store.getPickupEnabled(),
                includePickupAddress ? store.getPickupAddress() : null,
                !applyPlanLimits && completePlan ? store.getMelhorEnvioOriginAddress() : null,
                completePlan && store.getMelhorEnvioOriginAddress() != null
                        ? store.getMelhorEnvioOriginAddress().zip() : null,
                completePlan && Boolean.TRUE.equals(store.getLocalDeliveryEnabled()),
                store.getLocalDeliveryFee(),
                store.getFreeShippingMinAmount(),
                store.getShippingOriginZip(),
                store.getLocalDeliveryEta(),
                !completePlan || store.getDeliveryDistanceRanges() == null
                        ? List.of() : store.getDeliveryDistanceRanges(),
                store.getCategories() == null
                        ? List.of()
                        : store.getCategories().stream()
                                .map(CategoryPublicResponse::fromEntity)
                                .toList()
        );
    }

    public record CategoryPublicResponse(
            Long id,
            String name,
            String path,
            Long parentId
    ) {
        public static CategoryPublicResponse fromEntity(Category category) {
            return new CategoryPublicResponse(
                    category.getId(),
                    category.getName(),
                    category.getPath(),
                    category.getParentId()
            );
        }
    }
}
