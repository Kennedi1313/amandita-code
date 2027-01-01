package com.amandita.Sale;

import com.amandita.customer.CustomerDTO;
import com.amandita.customer.CustomerDTOMapper;
import com.amandita.product.ProductDTO;
import com.amandita.product.ProductDTOMapper;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import java.util.Set;

public record SaleResponse(
        Long id,
        Double totalPrice,
        LocalDateTime saleDate,
        CustomerDTO customer,
        String paymentMethod,
        String preferenceId,
        String paymentId,
        String status,
        Boolean cancellationRestock,
        String cancellationLabel,
        String cancellationRefund,
        boolean cancellationDeclined,
        Boolean shipment,
        String shippingMethod,
        Integer shippingFee,
        String shippingZip,
        ShippingAddress shippingAddress,
        String shippingQuote,
        String melhorEnvioShipmentId,
        String melhorEnvioTrackingCode,
        boolean sandboxTracking,
        String melhorEnvioLabelUrl,
        String melhorEnvioStatus,
        String melhorEnvioInvoiceKey,
        String externalTrackingCode,
        Long storeId,
        List<SaleItemDTO> items
) {

    public static SaleResponse fromEntity(Sale sale, ProductDTOMapper productMapper, CustomerDTOMapper customerMapper) {
        if (sale == null) return null;

        return new SaleResponse(
                sale.getId(),
                sale.getTotalPrice(),
                sale.getSaleDate(),
                customerForSale(sale, customerMapper),
                sale.getPaymentMethod(),
                sale.getPreferenceId(),
                sale.getPaymentId(),
                sale.getStatus(),
                sale.getCancellationRestock(),
                sale.getCancellationLabel(),
                sale.getCancellationRefund(),
                sale.wasCancellationDeclined(),
                sale.getShipment(),
                sale.getShippingMethod(),
                sale.getShippingFee(),
                sale.getShippingZip(),
                new ShippingAddress(
                        sale.getShippingAddressStreet(),
                        sale.getShippingAddressNumber(),
                        sale.getShippingAddressDistrict(),
                        sale.getShippingAddressCity(),
                        sale.getShippingAddressState(),
                        sale.getShippingAddressReference()),
                sale.getShippingQuote(),
                sale.getMelhorEnvioShipmentId(),
                sale.getMelhorEnvioTrackingCode(),
                "sandbox".equalsIgnoreCase(sale.getMelhorEnvioOperationEnvironment()),
                sale.getMelhorEnvioLabelUrl(),
                sale.getMelhorEnvioStatus(),
                sale.getMelhorEnvioInvoiceKey(),
                sale.getExternalTrackingCode(),
                sale.getStore() != null ? sale.getStore().getId() : null,

                sale.getSaleItems() != null
                        ? sale.getSaleItems().stream()
                        .map((item) -> SaleItemDTO.fromEntity(item, productMapper))
                        .filter(Objects::nonNull)
                        .toList()
                        : List.of()
        );
    }

    private static CustomerDTO customerForSale(Sale sale, CustomerDTOMapper customerMapper) {
        if (sale.getCustomer() != null) {
            return customerMapper.apply(sale.getCustomer());
        }
        if (sale.getGuestEmail() == null) {
            return null;
        }
        return new CustomerDTO(
                null,
                sale.getGuestName(),
                sale.getGuestEmail(),
                null,
                null,
                List.of(),
                sale.getGuestEmail(),
                null,
                sale.getGuestPhone(),
                Set.of(),
                sale.getGuestCpf()
        );
    }

    public record ShippingAddress(
            String street,
            Long number,
            String district,
            String city,
            String state,
            String reference
    ) {}

    private record SaleItemDTO(
            Long id,
            ProductDTO product,
            Integer quantity,
            Integer price,
            String variation
    ) {

        private static SaleItemDTO fromEntity(SaleItem item, ProductDTOMapper mapper) {
            if (item == null || item.getProduct() == null) {
                return null;
            }

            return new SaleItemDTO(
                    item.getId(),
                    mapper.apply(item.getProduct()),
                    item.getQuantity(),
                    item.getPrice(),
                    item.getVariation() != null && item.getVariation().getOptions() != null
                            ? item.getVariation().getOptions().values().stream().findFirst().orElse(null)
                            : null
            );
        }
    }
}
