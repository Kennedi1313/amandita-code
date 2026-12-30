package com.amandita.Sale;

import com.amandita.customer.Customer;
import jakarta.servlet.http.HttpServletRequest;
import org.apache.commons.lang3.StringUtils;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/order-requests")
public class OrderRequestController {
    private final SaleCancellationService cancellations;

    public OrderRequestController(SaleCancellationService cancellations) {
        this.cancellations = cancellations;
    }

    @PostMapping("/customer/{id}")
    public ResponseEntity<?> customer(@PathVariable Long id, HttpServletRequest request,
                                      Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()
                || !(authentication.getPrincipal() instanceof Customer customer)) {
            return ResponseEntity.notFound().build();
        }
        return submit(request, id, sale -> sale.getGuestAccessTokenHash() == null
                && sale.getCustomer() != null && customer.getId().equals(sale.getCustomer().getId()));
    }

    public record GuestRequest(String token) {}

    @PostMapping("/guest/{id}")
    public ResponseEntity<?> guest(@PathVariable Long id, HttpServletRequest request,
                                   @RequestBody GuestRequest body) {
        if (body == null || StringUtils.isBlank(body.token())) return ResponseEntity.notFound().build();
        return submit(request, id, sale -> sale.getGuestAccessTokenHash() != null
                && MercadoPagoPaymentController.tokenMatches(sale.getGuestAccessTokenHash(), body.token()));
    }

    private ResponseEntity<?> submit(HttpServletRequest request, Long id,
                                     java.util.function.Predicate<Sale> owner) {
        Long store = (Long) request.getAttribute("storeId");
        if (store == null) return ResponseEntity.notFound().build();
        try {
            cancellations.requestManual(store, id, owner);
            return ResponseEntity.ok(java.util.Map.of("requested", true));
        } catch (IllegalArgumentException exception) {
            return ResponseEntity.status(409).body(java.util.Map.of("message", exception.getMessage()));
        }
    }
}
