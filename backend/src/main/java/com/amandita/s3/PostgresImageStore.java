package com.amandita.s3;

import com.amandita.exception.ResourceNotFoundException;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@ConditionalOnProperty(name = "media.storage", havingValue = "postgres")
public class PostgresImageStore implements ImageStore {
    static final int MAX_FILE = 5 * 1024 * 1024;
    static final long MAX_TOTAL = 64L * 1024 * 1024;
    private final JdbcTemplate jdbc;

    public PostgresImageStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    @Transactional
    public void putObject(String bucket, String key, byte[] file) {
        if (file.length == 0 || file.length > MAX_FILE) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,
                    "Escolha uma imagem de até 5 MB.");
        }
        // Serialize quota checks across API replicas. The lock ends with the transaction.
        jdbc.execute("SELECT pg_advisory_xact_lock(172901, 1)");
        Long otherBytes = jdbc.queryForObject("""
                SELECT COALESCE(sum(octet_length(content)), 0)
                  FROM stage_media WHERE (bucket, object_key) <> (?, ?)
                """, Long.class, bucket, key);
        if (otherBytes == null || otherBytes + file.length > MAX_TOTAL) {
            throw new ResponseStatusException(HttpStatus.INSUFFICIENT_STORAGE,
                    "O espaço para fotos está cheio. Fale com o suporte.");
        }
        jdbc.update("""
                INSERT INTO stage_media (bucket, object_key, content) VALUES (?, ?, ?)
                ON CONFLICT (bucket, object_key) DO UPDATE
                SET content = EXCLUDED.content, updated_at = now()
                """, bucket, key, file);
    }

    @Override
    public byte[] getObject(String bucket, String key) {
        return jdbc.query("""
                SELECT content FROM stage_media WHERE bucket = ? AND object_key = ?
                """, (row, index) -> row.getBytes(1), bucket, key)
                .stream().findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Foto não encontrada."));
    }

    @Override
    @Transactional
    public void deleteObject(String bucket, String key) {
        jdbc.update("DELETE FROM stage_media WHERE bucket = ? AND object_key = ?", bucket, key);
    }
}
