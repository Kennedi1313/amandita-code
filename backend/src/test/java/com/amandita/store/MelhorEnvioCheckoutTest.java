package com.amandita.store;

import org.json.JSONObject;
import org.junit.jupiter.api.Test;

import static com.amandita.store.MelhorEnvioShipmentService.confirmsOrder;
import static org.junit.jupiter.api.Assertions.*;

class MelhorEnvioCheckoutTest {
    @Test
    void matchesOnlyTheRequestedShipment() {
        var checkout = new JSONObject("""
            {"purchase":{"id":"purchase","orders":[{"id":"shipping"}]}}
            """);
        assertTrue(confirmsOrder(checkout, "shipping"));
        assertFalse(confirmsOrder(checkout, "purchase"));
        assertFalse(confirmsOrder(checkout, "different"));
        assertTrue(confirmsOrder(new JSONObject().put("id", "shipping"), "shipping"));
        assertFalse(confirmsOrder(new JSONObject(), "shipping"));
    }
}
