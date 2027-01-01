-- Seed data awal UMB-Care: master data fasilitas dan kategori saja.
-- PENTING: jalankan SETELAH db/migrations/0001_init.sql,
-- 0002_triage.sql, dan 0003_affected_count.sql (seed menulis kolom
-- is_active dari migrasi 0003). scripts/db-setup.ts menjalankan urutan
-- 0001 + 0002 + 0003 + seed ini; mode --seed-only mengasumsikan ketiga
-- migrasi sudah terpasang.
--
-- Denah resmi: 1 gedung (Gedung Utama, 2 lantai), 10 ruangan/area aktif,
-- 40 PC praktikum (20 per lab di lantai 2). Slug QR ruangan = kode
-- ruangan dan slug QR aset = kode aset (mis. LAB-208, LAB208-PC-01),
-- sehingga stiker mengarah ke /lapor?room=LAB-208 atau
-- /lapor?asset=LAB208-PC-01.
--
-- Aman dijalankan ulang: divisi/kategori ON CONFLICT DO NOTHING; gedung,
-- ruangan, dan aset denah baru di-upsert by code agar nama/lantai/tipe
-- dan is_active=true tersinkron. Di akhir, master lama generik yang
-- dikenal dinonaktifkan (is_active=false), TIDAK dihapus, agar riwayat
-- tiket lama tetap punya relasi; QR lama jatuh ke pilihan manual.
-- Akun pengguna TIDAK dibuat di sini: akun demo berpassword tetap hanya
-- ada di db/seed-demo.sql yang opt-in lewat flag --demo.

BEGIN;

INSERT INTO divisions (name, description) VALUES
  ('IT & Lab Komputer', 'Menangani kerusakan PC, monitor, keyboard, mouse, dan software praktikum'),
  ('Jaringan & Wi-Fi', 'Menangani router, access point, dan kabel LAN'),
  ('Sarana & Prasarana', 'Menangani AC, lampu, kursi, meja, pintu, dan kebocoran'),
  ('Kebersihan & Sanitasi', 'Menangani kebersihan ruangan dan toilet')
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (division_id, name, default_priority)
SELECT d.id, c.name, c.default_priority::ticket_priority
FROM (VALUES
  ('IT & Lab Komputer', 'Hardware PC / Monitor', 'TINGGI'),
  ('IT & Lab Komputer', 'Software / OS Praktikum', 'SEDANG'),
  ('IT & Lab Komputer', 'Peripheral PC (Keyboard, Mouse, Headset)', 'SEDANG'),
  ('Jaringan & Wi-Fi', 'Jaringan Wi-Fi & LAN', 'TINGGI'),
  ('Jaringan & Wi-Fi', 'Router / Access Point', 'SEDANG'),
  ('Sarana & Prasarana', 'AC & Ventilasi', 'SEDANG'),
  ('Sarana & Prasarana', 'Listrik, Lampu & Stopkontak', 'TINGGI'),
  ('Sarana & Prasarana', 'Furniture (Kursi, Meja, Pintu)', 'RENDAH'),
  ('Sarana & Prasarana', 'Kebocoran & Plafon', 'TINGGI'),
  ('Sarana & Prasarana', 'Proyektor & Perangkat Kelas', 'SEDANG'),
  ('Kebersihan & Sanitasi', 'Kebersihan Ruangan', 'RENDAH'),
  ('Kebersihan & Sanitasi', 'Toilet & Sanitasi', 'SEDANG'),
  ('Kebersihan & Sanitasi', 'Sampah Menumpuk', 'RENDAH')
) AS c(division_name, name, default_priority)
JOIN divisions d ON d.name = c.division_name
ON CONFLICT (name) DO NOTHING;

INSERT INTO buildings (code, name, floors) VALUES
  ('GEDUNG-UTAMA', 'Gedung Utama Universitas Mayasari Bakti', 2)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  floors = EXCLUDED.floors;

-- Ruangan/area denah resmi. qr_code_slug = code.
INSERT INTO rooms (building_id, code, name, floor, room_type, qr_code_slug, is_active)
SELECT b.id, r.code, r.name, r.floor, r.room_type, r.code, TRUE
FROM (VALUES
  ('LAB-208', 'Lab Komputer 208', 2, 'LAB_KOMPUTER'),
  ('LAB-209', 'Lab Komputer 209', 2, 'LAB_KOMPUTER'),
  ('R-SERVER', 'Ruang Server', 2, 'KANTOR'),
  ('R-MARKETING', 'Ruang Marketing', 2, 'KANTOR'),
  ('R-DEKAN-FI', 'Ruang Dekan Fakultas Informatika', 2, 'KANTOR'),
  ('LOBI', 'Lobi Utama', 1, 'UMUM'),
  ('KORIDOR-L1', 'Koridor Lantai 1', 1, 'UMUM'),
  ('KELAS-101', 'Ruang Kelas 101', 1, 'KELAS'),
  ('PERPUSTAKAAN', 'Perpustakaan', 1, 'UMUM'),
  ('TOILET-L1', 'Toilet Lantai 1', 1, 'UMUM')
) AS r(code, name, floor, room_type)
JOIN buildings b ON b.code = 'GEDUNG-UTAMA'
WHERE TRUE
ON CONFLICT (code) DO UPDATE SET
  building_id = EXCLUDED.building_id,
  name = EXCLUDED.name,
  floor = EXCLUDED.floor,
  room_type = EXCLUDED.room_type,
  qr_code_slug = EXCLUDED.qr_code_slug,
  is_active = TRUE;

-- PC Lab Komputer 208: LAB208-PC-01 sampai LAB208-PC-20, slug = kode aset.
INSERT INTO assets (room_id, asset_code, name, asset_type, specs, qr_code_slug, is_active)
SELECT r.id,
       'LAB208-PC-' || LPAD(n::text, 2, '0'),
       'PC Praktikum ' || LPAD(n::text, 2, '0'),
       'PC',
       'Core i5, RAM 16GB, SSD 512GB',
       'LAB208-PC-' || LPAD(n::text, 2, '0'),
       TRUE
FROM rooms r
CROSS JOIN generate_series(1, 20) AS n
WHERE r.code = 'LAB-208'
ON CONFLICT (asset_code) DO UPDATE SET
  room_id = EXCLUDED.room_id,
  name = EXCLUDED.name,
  asset_type = EXCLUDED.asset_type,
  specs = EXCLUDED.specs,
  qr_code_slug = EXCLUDED.qr_code_slug,
  is_active = TRUE;

-- PC Lab Komputer 209: LAB209-PC-01 sampai LAB209-PC-20, slug = kode aset.
INSERT INTO assets (room_id, asset_code, name, asset_type, specs, qr_code_slug, is_active)
SELECT r.id,
       'LAB209-PC-' || LPAD(n::text, 2, '0'),
       'PC Praktikum ' || LPAD(n::text, 2, '0'),
       'PC',
       'Core i5, RAM 16GB, SSD 512GB',
       'LAB209-PC-' || LPAD(n::text, 2, '0'),
       TRUE
FROM rooms r
CROSS JOIN generate_series(1, 20) AS n
WHERE r.code = 'LAB-209'
ON CONFLICT (asset_code) DO UPDATE SET
  room_id = EXCLUDED.room_id,
  name = EXCLUDED.name,
  asset_type = EXCLUDED.asset_type,
  specs = EXCLUDED.specs,
  qr_code_slug = EXCLUDED.qr_code_slug,
  is_active = TRUE;

-- Master lama generik (seed sebelum denah resmi) dinonaktifkan, bukan
-- dihapus: tiket lama tetap berelasi, tetapi ruangan/aset ini tidak lagi
-- muncul di form laporan, label QR, atau generator QR admin.
UPDATE rooms SET is_active = FALSE
WHERE code IN (
  'LAB-KOM-1', 'LAB-KOM-2', 'R-101', 'R-102', 'R-201', 'R-DOSEN-A',
  'AULA-A', 'R-301', 'R-302', 'TOILET-B1', 'KANTOR-BAAK'
);

UPDATE assets SET is_active = FALSE
WHERE asset_code LIKE 'LAB1-%'
   OR asset_code LIKE 'LAB2-%'
   OR asset_code LIKE 'R101-%'
   OR asset_code LIKE 'R201-%'
   OR asset_code LIKE 'AULAA-%';

COMMIT;
