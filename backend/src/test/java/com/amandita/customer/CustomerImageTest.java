package com.amandita.customer;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

class CustomerImageTest {
    private final CustomerService service = mock(CustomerService.class);
    private final CustomerController controller = new CustomerController(service, null, null);
    private final MockHttpServletRequest request = new MockHttpServletRequest();

    @Test
    void anonymousAndOtherCustomersCannotViewAvatar() {
        Customer customer = mock(Customer.class);
        when(customer.getId()).thenReturn(2);
        var token = new UsernamePasswordAuthenticationToken(customer, null, List.of());
        assertThatThrownBy(() -> controller.getCustomerProfileImage(1, request, null))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> controller.getCustomerProfileImage(1, request, token))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    void avatarLookupIsScopedToAuthenticatedStoreForOwnerAndAdmin() {
        request.setAttribute("storeId", 7L);
        Customer customer = mock(Customer.class);
        when(customer.getId()).thenReturn(1);
        var owner = new UsernamePasswordAuthenticationToken(customer, null, List.of());
        var admin = new UsernamePasswordAuthenticationToken("admin", null,
                List.of(new SimpleGrantedAuthority("ROLE_ADMIN")));

        controller.getCustomerProfileImage(1, request, owner);
        controller.getCustomerProfileImage(2, request, admin);

        verify(service).getCustomerProfileImage(1, 7L);
        verify(service).getCustomerProfileImage(2, 7L);
    }
}
