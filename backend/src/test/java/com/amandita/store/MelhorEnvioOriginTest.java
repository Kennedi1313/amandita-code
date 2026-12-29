package com.amandita.store;

import org.json.JSONObject;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class MelhorEnvioOriginTest {
    @Test
    void readsNestedCityAndPostalCode() throws org.json.JSONException {
        var origin = MelhorEnvioOauthController.toPickupAddress(new JSONObject("""
                {"postal_code":"01001-000","address":"Praça da Sé","number":"1","district":"Sé",
                 "city":{"name":"São Paulo","state":{"state_abbr":"SP"}}}
                """));
        assertEquals("01001000", origin.zip());
        assertEquals("São Paulo", origin.city());
        assertTrue(MelhorEnvioOauthController.validOrigin(origin));
    }

    @Test
    void rejectsIncompleteAddresses() {
        assertFalse(MelhorEnvioOauthController.validOrigin(null));
        for (String zip : new String[]{"1234", "", "01A01-000"}) {
            assertFalse(MelhorEnvioOauthController.validOrigin(
                    new PickupAddress(zip, "Rua", "2", "Centro", "São Paulo", "SP", "")));
        }
        assertFalse(MelhorEnvioOauthController.validOrigin(
                new PickupAddress("01001000", "Rua", "", "Centro", "São Paulo", "SP", "")));
    }
}
