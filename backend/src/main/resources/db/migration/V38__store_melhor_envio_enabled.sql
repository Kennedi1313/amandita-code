ALTER TABLE store ADD COLUMN melhor_envio_enabled boolean NOT NULL DEFAULT true;

-- New stores start disabled until they connect an account.
ALTER TABLE store ALTER COLUMN melhor_envio_enabled SET DEFAULT false;
