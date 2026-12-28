package com.amandita.store;

import com.amandita.exception.RequestValidationException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class StoreRegistrationServiceTest {
    @Test
    void normalizesTheShopNameBeforeCheckingItsLength() {
        assertThat(StoreRegistrationService.normalizeSubdomain("  Pães & Café  "))
                .isEqualTo("paes-cafe");
        String maximum = "a".repeat(63);
        assertThat(StoreRegistrationService.normalizeSubdomain(maximum)).isEqualTo(maximum);
        assertThatThrownBy(() -> StoreRegistrationService.normalizeSubdomain(maximum + "b"))
                .isInstanceOf(RequestValidationException.class);
    }

    @Test
    void rejectsReservedAddressesAfterNormalization() {
        assertThatThrownBy(() -> StoreRegistrationService.normalizeSubdomain(" ÁDMIN "))
                .isInstanceOf(RequestValidationException.class);
    }
}
