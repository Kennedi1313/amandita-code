package com.amandita.s3;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class PostgresImageStoreTest {
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final PostgresImageStore images = new PostgresImageStore(jdbc);

    @Test
    void refusesLargeImagesWithoutQueryingTheDatabase() {
        var error = assertThrows(ResponseStatusException.class,
                () -> images.putObject("test", "a", new byte[PostgresImageStore.MAX_FILE + 1]));
        assertEquals(413, error.getStatusCode().value());
        verifyNoInteractions(jdbc);
    }

    @Test
    void rejectsObjectThatExceedsSharedLimit() {
        when(jdbc.queryForObject(anyString(), eq(Long.class), eq("test"), eq("a")))
                .thenReturn(PostgresImageStore.MAX_TOTAL);
        var error = assertThrows(ResponseStatusException.class,
                () -> images.putObject("test", "a", new byte[]{1}));
        assertEquals(507, error.getStatusCode().value());
        verify(jdbc, never()).update(anyString(), anyString(), anyString(), any(byte[].class));
    }

    @Test
    void replacementThatFitsAtLimitCanBeSaved() {
        when(jdbc.queryForObject(contains("<>"), eq(Long.class), eq("test"), eq("a")))
                .thenReturn(PostgresImageStore.MAX_TOTAL - 1);
        byte[] content = {42};
        images.putObject("test", "a", content);
        verify(jdbc).update(contains("ON CONFLICT"), eq("test"), eq("a"), eq(content));
    }
}
