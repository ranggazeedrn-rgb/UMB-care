-- Migrasi 0002: kolom triage anti-iseng pada tiket (Phase 3).
-- Idempoten: aman dijalankan ulang di database yang sudah berisi
-- migrasi 0001 + seed (mis. Supabase umb-care) maupun database baru.
-- Kolom nullable: tiket lama tanpa hasil triage tetap sah dan tampil
-- netral di dashboard admin. Triage hanya label + alasan + saran
-- prioritas; tidak pernah menolak/menghapus/mengubah status tiket.

BEGIN;

DO $$ BEGIN
  CREATE TYPE triage_status AS ENUM ('VALID', 'PERLU_CEK', 'INDIKASI_TES');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE tickets
  ADD COLUMN IF NOT EXISTS triage_status triage_status,
  ADD COLUMN IF NOT EXISTS triage_reason TEXT,
  ADD COLUMN IF NOT EXISTS triage_suggested_priority ticket_priority,
  ADD COLUMN IF NOT EXISTS triage_checked_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_tickets_triage ON tickets (triage_status);

COMMIT;
