package com.amandita.Sale;

import com.amandita.customer.CustomerDTOMapper;
import com.amandita.product.ProductDTOMapper;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;

@RestController
@RequestMapping("/api/v1/products/sales")
@Transactional(readOnly = true)
public class AdminSalesController {
    private final SaleRepository sales;
    private final ProductDTOMapper products;
    private final CustomerDTOMapper customers;
    private final JdbcClient jdbc;

    public AdminSalesController(SaleRepository sales, ProductDTOMapper products,
                               CustomerDTOMapper customers, JdbcClient jdbc) {
        this.sales = sales;
        this.products = products;
        this.customers = customers;
        this.jdbc = jdbc;
    }

    @GetMapping("/search")
    public Page<SaleResponse> search(@RequestAttribute Long storeId,
                                     @RequestParam(defaultValue = "0") int page,
                                     @RequestParam(defaultValue = "") String term,
                                     @RequestParam(defaultValue = "TODOS") String status) {
        return sales.searchAdminSales(storeId, term.trim(), status, PageRequest.of(page, 10))
                .map(this::response);
    }

    private SaleResponse response(Sale sale) {
        return SaleResponse.fromEntity(sale, products, customers);
    }

    @GetMapping("/customer/{customerId}")
    public Page<SaleResponse> customerSales(@RequestAttribute Long storeId,
                                            @PathVariable Integer customerId,
                                            @RequestParam(defaultValue = "0") int page) {
        return sales.findAllByCustomer_IdAndStore_IdOrderBySaleDateDescIdDesc(
                customerId, storeId, PageRequest.of(Math.max(0, page), 10))
                .map(this::response);
    }

    @GetMapping("/guests")
    public Page<SaleRepository.GuestBuyer> guests(@RequestAttribute Long storeId,
                                                   @RequestParam(defaultValue = "0") int page) {
        return sales.findGuestBuyers(storeId, PageRequest.of(Math.max(0, page), 50));
    }

    @GetMapping("/guests/orders")
    public Page<SaleResponse> guestSales(@RequestAttribute Long storeId,
                                        @RequestParam String email,
                                        @RequestParam(defaultValue = "0") int page) {
        return sales.findAllByGuestEmailIgnoreCaseAndStore_IdAndCustomerIsNullOrderBySaleDateDescIdDesc(
                email.trim(), storeId, PageRequest.of(Math.max(0, page), 10))
                .map(this::response);
    }

    @GetMapping("/detail/{saleId}")
    public SaleResponse sale(@RequestAttribute Long storeId, @PathVariable Long saleId) {
        return sales.findByIdAndStoreId(saleId, storeId)
                .map(this::response)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    public record Day(LocalDate date, long orders, long confirmed, long amount) {}
    public record TopProduct(long id, String name, long quantity, long revenue) {}
    public record Overview(LocalDate start, List<Day> days, List<TopProduct> topProducts,
                           List<SaleResponse> recentSales) {}

    private static final String PERIOD = """
            s.store_id = :store AND s.sale_date >= :start AND s.sale_date < :end
            """;
    private static final String CONFIRMED = "('APROVADO','PREPARANDO','ENVIADO','ENTREGUE')";

    @GetMapping("/overview")
    public Overview overview(@RequestAttribute Long storeId,
                             @RequestParam(defaultValue = "7") int days,
                             @RequestParam(defaultValue = "America/Fortaleza") ZoneId zone) {
        if (days != 7 && days != 30) throw new IllegalArgumentException("Período inválido.");
        LocalDate tomorrow = LocalDate.now(zone).plusDays(1);
        LocalDate start = tomorrow.minusDays(days);
        var from = start.atStartOfDay(zone).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
        var until = tomorrow.atStartOfDay(zone).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();

        // Older orders stored the total in reais. Compare with item cents before summing.
        var daily = jdbc.sql("""
                WITH orders AS (
                    SELECT s.id, s.sale_date, upper(s.status) AS status, s.total_price,
                           coalesce(sum(cast(i.price as bigint) * i.quantity), 0) AS items
                    FROM sale s LEFT JOIN sale_item i ON i.sale_id = s.id
                    WHERE %s
                    GROUP BY s.id
                )
                SELECT cast((sale_date AT TIME ZONE 'UTC') AT TIME ZONE :zone as date) AS date,
                       count(*) AS orders,
                       count(*) FILTER (WHERE status IN %s) AS confirmed,
                       coalesce(sum(greatest(items, round(cast(total_price as numeric) *
                           CASE WHEN total_price > 0 AND (items = 0 OR total_price < items)
                                THEN 100 ELSE 1 END))) FILTER (WHERE status IN %s), 0) AS amount
                FROM orders GROUP BY 1 ORDER BY 1
                """.formatted(PERIOD, CONFIRMED, CONFIRMED))
                .param("store", storeId).param("start", from).param("end", until)
                .param("zone", zone.getId()).query(Day.class).list();

        var top = jdbc.sql("""
                SELECT p.id, p.name, sum(i.quantity) AS quantity,
                       sum(cast(i.price as bigint) * i.quantity) AS revenue
                FROM sale s JOIN sale_item i ON i.sale_id = s.id JOIN product p ON p.id = i.product_id
                WHERE %s AND upper(s.status) IN %s
                GROUP BY p.id, p.name ORDER BY quantity DESC, p.id LIMIT 5
                """.formatted(PERIOD, CONFIRMED))
                .param("store", storeId).param("start", from).param("end", until)
                .query(TopProduct.class).list();

        return new Overview(start, daily, top, sales.findTop3ByStoreIdOrderBySaleDateDescIdDesc(storeId)
                .stream().map(this::response).toList());
    }
}
