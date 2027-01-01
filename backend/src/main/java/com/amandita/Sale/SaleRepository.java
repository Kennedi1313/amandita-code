package com.amandita.Sale;

import jakarta.transaction.Transactional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;
import java.util.List;
import jakarta.persistence.LockModeType;

@Transactional
public interface SaleRepository extends JpaRepository<Sale, Long> {
    Page<Sale> findAllByStoreId(Long storeId, Pageable pageable);
    Page<Sale> findAllByCustomer_IdAndStore_IdOrderBySaleDateDescIdDesc(
            Integer customerId, Long storeId, Pageable pageable);
    Page<Sale> findAllByGuestEmailIgnoreCaseAndStore_IdAndCustomerIsNullOrderBySaleDateDescIdDesc(
            String email, Long storeId, Pageable pageable);

    interface GuestBuyer {
        String getEmail();
        String getName();
        String getPhone();
    }

    @Query(value = """
            SELECT email, name, phone FROM (
                SELECT DISTINCT ON (lower(guest_email))
                    lower(guest_email) AS email, guest_name AS name, guest_phone AS phone, sale_date
                FROM sale
                WHERE store_id = :storeId AND customer_id IS NULL
                  AND nullif(trim(guest_email), '') IS NOT NULL
                ORDER BY lower(guest_email), sale_date DESC, id DESC
            ) guests ORDER BY sale_date DESC, email
            """,
            countQuery = """
            SELECT count(DISTINCT lower(guest_email)) FROM sale
            WHERE store_id = :storeId AND customer_id IS NULL
              AND nullif(trim(guest_email), '') IS NOT NULL
            """, nativeQuery = true)
    Page<GuestBuyer> findGuestBuyers(Long storeId, Pageable pageable);
    Page<Sale> findAllByStoreIdAndIdLessThan(Long storeId, Long beforeId, Pageable pageable);
    Page<Sale> findAllByCustomer_EmailAndStoreIdAndIdLessThan(
            String email, Long storeId, Long beforeId, Pageable pageable);
    List<Sale> findTop3ByStoreIdOrderBySaleDateDescIdDesc(Long storeId);

    @Query(value = """
            SELECT id, store_id FROM sale WHERE ((status = 'CANCELANDO' AND coalesce(cancellation_refund, 'PENDING') <> 'REVIEW') OR (status = 'CANCELADO' AND cancellation_label = 'REQUESTED'))
                AND (cancellation_attempts < 6 OR (status = 'CANCELADO' AND cancellation_attempts < 48 AND cancellation_updated < CURRENT_TIMESTAMP - INTERVAL '20 minutes'))
                AND cancellation_updated < CURRENT_TIMESTAMP - INTERVAL '2 minutes'
            ORDER BY cancellation_updated LIMIT 10
            """, nativeQuery = true)
    List<Object[]> pendingCancellations();

    String ADMIN_FILTER = """
            FROM sale s LEFT JOIN customer c ON c.id = s.customer_id
            WHERE s.store_id = :storeId
              AND (:status = 'TODOS' OR upper(coalesce(s.status, 'PENDENTE')) = :status
                   OR (:status = 'CANCELADOS' AND upper(s.status) IN ('CANCELADO','RECUSADO')))
              AND (:term = '' OR strpos(lower(concat_ws(' ', s.id, s.status,
                   coalesce(c.name, s.guest_name), coalesce(c.email, s.guest_email),
                   coalesce(c.phone, s.guest_phone), coalesce(c.cpf, s.guest_cpf))), lower(:term)) > 0)
            """;

    @Query(value = "SELECT s.* " + ADMIN_FILTER + " ORDER BY s.sale_date DESC, s.id DESC",
            countQuery = "SELECT count(*) " + ADMIN_FILTER, nativeQuery = true)
    Page<Sale> searchAdminSales(Long storeId, String term, String status, Pageable pageable);

    long countByStore_Id(Long storeId);

    @Query(value = """
            SELECT COALESCE(SUM(GREATEST(
                COALESCE(items.items_total_cents, 0),
                ROUND(CASE
                    WHEN s.total_price > 0
                     AND (COALESCE(items.items_total_cents, 0) = 0
                       OR s.total_price < items.items_total_cents)
                    THEN s.total_price::numeric * 100
                    ELSE s.total_price::numeric
                END)
            )), 0) / 100.0
            FROM sale s
            LEFT JOIN (
                SELECT sale_id, SUM(price * quantity) AS items_total_cents
                FROM sale_item
                GROUP BY sale_id
            ) items ON items.sale_id = s.id
            WHERE s.store_id = :storeId
              AND s.status IN ('APROVADO', 'PREPARANDO', 'ENVIADO', 'ENTREGUE')
            """, nativeQuery = true)
    Double sumTotalPriceByStoreId(@org.springframework.data.repository.query.Param("storeId") Long storeId);

    long countBySaleDateAfter(java.time.LocalDateTime fromDate);

    long countByStore_IdAndSaleDateAfter(Long storeId, java.time.LocalDateTime fromDate);

    long countByStatus(String status);

    long countByStore_IdAndStatus(Long storeId, String status);

    List<Sale> findTop10ByStore_IdOrderBySaleDateDesc(Long storeId);

    @Query("SELECT COUNT(DISTINCT s.store.id) FROM Sale s WHERE s.saleDate >= :fromDate AND s.status IN ('APROVADO', 'PREPARANDO', 'ENVIADO', 'ENTREGUE')")
    long countStoresWithConfirmedSaleSince(
            @org.springframework.data.repository.query.Param("fromDate") java.time.LocalDateTime fromDate);

    @Query(value = """
            SELECT COALESCE(SUM(GREATEST(
                COALESCE(items.items_total_cents, 0),
                ROUND(CASE
                    WHEN s.total_price > 0
                     AND (COALESCE(items.items_total_cents, 0) = 0
                       OR s.total_price < items.items_total_cents)
                    THEN s.total_price::numeric * 100
                    ELSE s.total_price::numeric
                END)
            )), 0) / 100.0
            FROM sale s
            LEFT JOIN (
                SELECT sale_id, SUM(price * quantity) AS items_total_cents
                FROM sale_item
                GROUP BY sale_id
            ) items ON items.sale_id = s.id
            WHERE s.sale_date >= :fromDate
              AND s.status IN ('APROVADO', 'PREPARANDO', 'ENVIADO', 'ENTREGUE')
            """, nativeQuery = true)
    Double sumConfirmedSalesSince(
            @org.springframework.data.repository.query.Param("fromDate") java.time.LocalDateTime fromDate);

    @Query(value = """
            SELECT COALESCE(SUM(GREATEST(
                COALESCE(items.items_total_cents, 0),
                ROUND(CASE
                    WHEN s.total_price > 0
                     AND (COALESCE(items.items_total_cents, 0) = 0
                       OR s.total_price < items.items_total_cents)
                    THEN s.total_price::numeric * 100
                    ELSE s.total_price::numeric
                END)
            )), 0) / 100.0
            FROM sale s
            LEFT JOIN (
                SELECT sale_id, SUM(price * quantity) AS items_total_cents
                FROM sale_item
                GROUP BY sale_id
            ) items ON items.sale_id = s.id
            WHERE s.sale_date >= :fromDate
              AND s.store_id = :storeId
              AND s.status IN ('APROVADO', 'PREPARANDO', 'ENVIADO', 'ENTREGUE')
            """, nativeQuery = true)
    Double sumConfirmedSalesSinceForStore(
            @org.springframework.data.repository.query.Param("fromDate") java.time.LocalDateTime fromDate,
            @org.springframework.data.repository.query.Param("storeId") Long storeId);

    @Query(value = """
            SELECT CAST(sale_date AS DATE) AS sale_day,
                   COUNT(*) AS order_count,
                   COUNT(*) FILTER (WHERE s.status IN ('APROVADO', 'PREPARANDO', 'ENVIADO', 'ENTREGUE')) AS confirmed_count,
                   COALESCE(SUM(GREATEST(
                       COALESCE(items.items_total_cents, 0),
                       ROUND(CASE
                           WHEN s.total_price > 0
                            AND (COALESCE(items.items_total_cents, 0) = 0
                              OR s.total_price < items.items_total_cents)
                           THEN s.total_price::numeric * 100
                           ELSE s.total_price::numeric
                       END)
                   )) FILTER (WHERE s.status IN ('APROVADO', 'PREPARANDO', 'ENVIADO', 'ENTREGUE')), 0) / 100.0 AS confirmed_total
            FROM sale s
            LEFT JOIN (
                SELECT sale_id, SUM(price * quantity) AS items_total_cents
                FROM sale_item
                GROUP BY sale_id
            ) items ON items.sale_id = s.id
            WHERE s.sale_date >= :fromDate
            GROUP BY CAST(s.sale_date AS DATE)
            ORDER BY sale_day
            """, nativeQuery = true)
    List<Object[]> findPlatformDailySales(
            @org.springframework.data.repository.query.Param("fromDate") java.time.LocalDateTime fromDate);

    @Query(value = """
            SELECT CAST(s.sale_date AS DATE) AS sale_day,
                   COUNT(*) AS order_count,
                   COUNT(*) FILTER (WHERE s.status IN ('APROVADO', 'PREPARANDO', 'ENVIADO', 'ENTREGUE')) AS confirmed_count,
                   COALESCE(SUM(GREATEST(
                       COALESCE(items.items_total_cents, 0),
                       ROUND(CASE
                           WHEN s.total_price > 0
                            AND (COALESCE(items.items_total_cents, 0) = 0
                              OR s.total_price < items.items_total_cents)
                           THEN s.total_price::numeric * 100
                           ELSE s.total_price::numeric
                       END)
                   )) FILTER (WHERE s.status IN ('APROVADO', 'PREPARANDO', 'ENVIADO', 'ENTREGUE')), 0) / 100.0 AS confirmed_total
            FROM sale s
            LEFT JOIN (
                SELECT sale_id, SUM(price * quantity) AS items_total_cents
                FROM sale_item
                GROUP BY sale_id
            ) items ON items.sale_id = s.id
            WHERE s.sale_date >= :fromDate
              AND s.store_id = :storeId
            GROUP BY CAST(s.sale_date AS DATE)
            ORDER BY sale_day
            """, nativeQuery = true)
    List<Object[]> findPlatformDailyStoreSales(
            @org.springframework.data.repository.query.Param("fromDate") java.time.LocalDateTime fromDate,
            @org.springframework.data.repository.query.Param("storeId") Long storeId);

    List<Sale> findByStore_IdAndPaymentMethodAndStatus(Long storeId, String paymentMethod, String status);

    @Query("""
            SELECT DISTINCT s.store.id FROM Sale s
            WHERE s.paymentMethod = 'MERCADO_PAGO' AND s.status = 'PENDENTE'
            """)
    List<Long> findStoreIdsWithPendingMercadoPagoSales();

    @Query("SELECT s FROM Sale s JOIN s.customer c WHERE c.email = ?1")
    Page<Sale> findAllByUserEmail(String email, Pageable pageable);

    @Query("SELECT s FROM Sale s JOIN s.customer c WHERE c.email = ?1 AND s.store.id = ?2")
    Page<Sale> findAllByUserEmailAndStoreId(String email, Long storeId, Pageable pageable);

    Optional<Sale> findByIdAndStoreId(Long id, Long storeId);

    Optional<Sale> findByPreferenceId(String preferenceId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM Sale s WHERE s.id = ?1")
    Optional<Sale> findByIdForUpdate(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM Sale s WHERE s.preferenceId = ?1")
    Optional<Sale> findByPreferenceIdForUpdate(String preferenceId);
}
