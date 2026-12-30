package com.amandita.Sale;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/products/sales")
public class SaleCancellationController {
    private final SaleCancellationService service;

    public SaleCancellationController(SaleCancellationService service) {
        this.service = service;
    }

    public record Cancellation(Boolean restock) {}

    @PostMapping("/{id}/dismiss-request")
    public ResponseEntity<?> dismiss(@PathVariable Long id, HttpServletRequest request) {
        Long store = (Long) request.getAttribute("storeId");
        if (store == null) return ResponseEntity.badRequest().build();
        try {
            service.dismissRequest(store, id);
            return ResponseEntity.ok().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(409).body(java.util.Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<?> cancel(@PathVariable Long id, @RequestBody Cancellation body,
                                    HttpServletRequest request) {
        Long storeId = (Long) request.getAttribute("storeId");
        if (storeId == null || body.restock() == null) return ResponseEntity.badRequest().build();
        try {
            return ResponseEntity.ok(service.cancelManually(storeId, id, body.restock()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(409).body(java.util.Map.of("message", e.getMessage()));
        }
    }
}
