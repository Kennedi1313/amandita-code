ALTER TABLE store ADD COLUMN mercado_pago_enabled boolean NOT NULL DEFAULT true;

-- New stores start disabled until they connect an account.
ALTER TABLE store ALTER COLUMN mercado_pago_enabled SET DEFAULT false;
