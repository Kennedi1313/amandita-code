package com.amandita.Sale;

import org.springframework.data.domain.Page;

import java.util.List;
import java.util.Optional;

public interface SaleDao {
    Page<Sale> selectAllSales(Long storeId, Long beforeId);
    List<Sale> findPendingMercadoPagoSales(Long storeId);
    List<Long> findStoreIdsWithPendingMercadoPagoSales();
    Sale insertSale(Sale sale);
    Optional<Sale> findById(Long id);
    Optional<Sale> findByIdAndStoreId(Long id, Long storeId);
    Optional<Sale> findByPreferenceId(String preferenceId);
    Optional<Sale> findByIdForUpdate(Long id);
    Optional<Sale> findByPreferenceIdForUpdate(String preferenceId);
    Page<Sale> findByUserEmail(String email, Long storeId, Long beforeId);
}
