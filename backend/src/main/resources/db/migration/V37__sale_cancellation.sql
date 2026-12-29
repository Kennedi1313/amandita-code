ALTER TABLE sale
    ADD COLUMN cancellation_restock boolean,
    ADD COLUMN cancellation_label varchar(24),
    ADD COLUMN cancellation_refund varchar(24),
    ADD COLUMN cancellation_attempts integer NOT NULL DEFAULT 0,
    ADD COLUMN cancellation_updated timestamp;

CREATE INDEX sale_cancel_retry ON sale (cancellation_updated)
    WHERE status = 'CANCELANDO';
