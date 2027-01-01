-- Migrasi 0003: jumlah terdampak per tiket + penanda aktif master lokasi.
-- Idempoten: aman dijalankan ulang di database yang sudah berisi migrasi
-- 0001 + 0002 + seed lama maupun database baru.
-- - tickets.affected_count: 1 = pelapor awal; naik lewat "+1 saya juga
--   mengalami ini" pada tiket aktif (tanpa log timeline, anti-spam).
-- - rooms.is_active / assets.is_active: master lama generik dinonaktifkan
--   oleh seed.sql (bukan dihapus) agar riwayat tiket dan QR lama tetap
--   punya relasi, tetapi tidak lagi ditawarkan di form/QR baru.
-- Jalankan migrasi ini SEBELUM db/seed.sql versi denah baru, karena seed
-- menulis kolom is_active.

BEGIN;

ALTER TABLE tickets
  ADD COLUMN IF NOT EXISTS affected_count INT NOT NULL DEFAULT 1;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'tickets_affected_count_check'
      AND conrelid = 'tickets'::regclass
  ) THEN
    ALTER TABLE tickets
      ADD CONSTRAINT tickets_affected_count_check CHECK (affected_count >= 1);
  END IF;
END $$;

ALTER TABLE rooms
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE assets
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

COMMIT;
