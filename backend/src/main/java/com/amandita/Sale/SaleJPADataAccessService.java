package com.amandita.Sale;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.List;

@Repository
public class SaleJPADataAccessService implements SaleDao {
    private final SaleRepository saleRepository;

    public SaleJPADataAccessService(SaleRepository saleRepository) {
        this.saleRepository = saleRepository;
    }

    @Override
    public Page<Sale> selectAllSales(Long storeId, Long beforeId) {
        Pageable pageable = PageRequest.of(0, 100, Sort.by(Sort.Direction.DESC, "id"));
        return beforeId == null
                ? saleRepository.findAllByStoreId(storeId, pageable)
                : saleRepository.findAllByStoreIdAndIdLessThan(storeId, beforeId, pageable);
    }

    @Override
    public List<Sale> findPendingMercadoPagoSales(Long storeId) {
        return saleRepository.findByStore_IdAndPaymentMethodAndStatus(
                storeId, "MERCADO_PAGO", "PENDENTE");
    }

    @Override
    public List<Long> findStoreIdsWithPendingMercadoPagoSales() {
        return saleRepository.findStoreIdsWithPendingMercadoPagoSales();
    }

    @Override
    public Sale insertSale(Sale sale) {
        return this.saleRepository.save(sale);
    }

    public Optional<Sale> findById(Long id) {
        return this.saleRepository.findById(id);
    }

    public Optional<Sale> findByIdAndStoreId(Long id, Long storeId) {
        return this.saleRepository.findByIdAndStoreId(id, storeId);
    }

    public Optional<Sale> findByPreferenceId(String preferenceId) {
        return this.saleRepository.findByPreferenceId(preferenceId);
    }

    public Optional<Sale> findByIdForUpdate(Long id) {
        return this.saleRepository.findByIdForUpdate(id);
    }

    public Optional<Sale> findByPreferenceIdForUpdate(String preferenceId) {
        return this.saleRepository.findByPreferenceIdForUpdate(preferenceId);
    }

    public Page<Sale> findByUserEmail(String email, Long storeId, Long beforeId) {
        Pageable pageable = PageRequest.of(0, 100, Sort.by(Sort.Direction.DESC, "id"));
        return beforeId == null
                ? saleRepository.findAllByUserEmailAndStoreId(email, storeId, pageable)
                : saleRepository.findAllByCustomer_EmailAndStoreIdAndIdLessThan(email, storeId, beforeId, pageable);
    }
}
