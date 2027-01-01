-- Skema awal UMB-Care (PostgreSQL 14+).
-- Mengikuti PRD bagian 7, ditambah trigger updated_at, constraint rating,
-- dan index pendukung untuk query timeline dan filter dashboard.
-- Aman dijalankan ulang (IF NOT EXISTS / tangkap duplicate_object) agar
-- scripts/db-setup.ts bisa diulang. Catatan: menjalankan ulang tidak
-- memperbarui definisi tabel yang sudah ada; perubahan skema berikutnya
-- wajib lewat file migrasi baru.

BEGIN;

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('PELAPOR', 'TEKNISI', 'ADMIN');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE ticket_priority AS ENUM ('RENDAH', 'SEDANG', 'TINGGI', 'KRITIS');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE ticket_status AS ENUM (
    'MENUNGGU',
    'DIPROSES',
    'MENUNGGU_SPAREPART',
    'SELESAI',
    'DITOLAK'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE asset_status AS ENUM ('AKTIF', 'RUSAK', 'PERBAIKAN', 'NONAKTIF');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS divisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'PELAPOR',
  division_id UUID REFERENCES divisions(id) ON DELETE SET NULL,
  nim_or_nip VARCHAR(50),
  phone VARCHAR(30),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS buildings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  floors INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  code VARCHAR(30) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  floor INT NOT NULL DEFAULT 1,
  room_type VARCHAR(50) NOT NULL,
  qr_code_slug VARCHAR(100) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  asset_code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  asset_type VARCHAR(50) NOT NULL,
  specs TEXT,
  qr_code_slug VARCHAR(100) NOT NULL UNIQUE,
  status asset_status NOT NULL DEFAULT 'AKTIF',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  division_id UUID NOT NULL REFERENCES divisions(id) ON DELETE RESTRICT,
  name VARCHAR(100) NOT NULL UNIQUE,
  default_priority ticket_priority NOT NULL DEFAULT 'SEDANG',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_code VARCHAR(30) NOT NULL UNIQUE,
  reporter_id UUID REFERENCES users(id) ON DELETE SET NULL,
  reporter_name VARCHAR(150) NOT NULL,
  reporter_contact VARCHAR(100),

  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  division_id UUID NOT NULL REFERENCES divisions(id) ON DELETE RESTRICT,
  assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,

  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  asset_id UUID REFERENCES assets(id) ON DELETE SET NULL,

  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  photo_url TEXT,
  priority ticket_priority NOT NULL DEFAULT 'SEDANG',
  status ticket_status NOT NULL DEFAULT 'MENUNGGU',

  resolution_note TEXT,
  resolution_photo_url TEXT,
  rating SMALLINT CONSTRAINT tickets_rating_check CHECK (rating BETWEEN 1 AND 5),
  feedback TEXT,

  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ticket_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_name VARCHAR(150) NOT NULL,
  previous_status ticket_status,
  new_status ticket_status NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER tickets_set_updated_at
BEFORE UPDATE ON tickets
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
CREATE INDEX IF NOT EXISTS idx_tickets_division ON tickets(division_id);
CREATE INDEX IF NOT EXISTS idx_tickets_room ON tickets(room_id);
CREATE INDEX IF NOT EXISTS idx_tickets_asset ON tickets(asset_id);
CREATE INDEX IF NOT EXISTS idx_tickets_created_at ON tickets(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_assets_room ON assets(room_id);

CREATE INDEX IF NOT EXISTS idx_ticket_logs_ticket ON ticket_logs(ticket_id, created_at);
CREATE INDEX IF NOT EXISTS idx_tickets_reporter ON tickets(reporter_id);
CREATE INDEX IF NOT EXISTS idx_tickets_assigned_to ON tickets(assigned_to);
CREATE INDEX IF NOT EXISTS idx_rooms_building ON rooms(building_id);
CREATE INDEX IF NOT EXISTS idx_categories_division ON categories(division_id);
CREATE INDEX IF NOT EXISTS idx_users_division ON users(division_id);

COMMIT;
