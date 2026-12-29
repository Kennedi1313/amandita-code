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

    @PostMapping("/{id}/cancel")
    public ResponseEntity<?> cancel(@PathVariable Long id, @RequestBody Cancellation body,
                                    HttpServletRequest request) {
        Long storeId = (Long) request.getAttribute("storeId");
        if (storeId == null || body.restock() == null) return ResponseEntity.badRequest().build();
        try {
            return ResponseEntity.ok(service.cancel(storeId, id, body.restock()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(409).body(java.util.Map.of("message", e.getMessage()));
        }
    }
}
