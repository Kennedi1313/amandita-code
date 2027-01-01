-- Apply only to the Mostra stage database, before enabling MEDIA_STORAGE=postgres.
CREATE TABLE IF NOT EXISTS stage_media (
    bucket text NOT NULL,
    object_key text NOT NULL,
    content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 5242880),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (bucket, object_key)
);
