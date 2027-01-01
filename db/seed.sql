-- Seed data awal UMB-Care: master data fasilitas, kategori, dan akun development.
-- Jalankan setelah db/migrations/0001_init.sql. Semua insert aman diulang.
-- Akun di bawah hanya untuk development. Password: UMBCare2027! (hash bcrypt via pgcrypto).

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
  ('GD-A', 'Gedung A', 3),
  ('GD-B', 'Gedung B', 2)
ON CONFLICT (code) DO NOTHING;

INSERT INTO rooms (building_id, code, name, floor, room_type, qr_code_slug)
SELECT b.id, r.code, r.name, r.floor, r.room_type, r.qr_code_slug
FROM (VALUES
  ('GD-A', 'LAB-KOM-1', 'Lab Komputer 1', 1, 'LAB_KOMPUTER', 'LAB1'),
  ('GD-A', 'LAB-KOM-2', 'Lab Komputer 2', 1, 'LAB_KOMPUTER', 'LAB2'),
  ('GD-A', 'R-101', 'Ruang Kelas 101', 1, 'KELAS', 'R101'),
  ('GD-A', 'R-102', 'Ruang Kelas 102', 1, 'KELAS', 'R102'),
  ('GD-A', 'R-201', 'Ruang Kelas 201', 2, 'KELAS', 'R201'),
  ('GD-A', 'R-DOSEN-A', 'Ruang Dosen Gedung A', 2, 'KANTOR', 'RDOSENA'),
  ('GD-A', 'AULA-A', 'Aula Gedung A', 3, 'UMUM', 'AULAA'),
  ('GD-B', 'R-301', 'Ruang Kelas 301', 1, 'KELAS', 'R301'),
  ('GD-B', 'R-302', 'Ruang Kelas 302', 2, 'KELAS', 'R302'),
  ('GD-B', 'TOILET-B1', 'Toilet Gedung B Lantai 1', 1, 'UMUM', 'TOILETB1'),
  ('GD-B', 'KANTOR-BAAK', 'Kantor BAAK', 1, 'KANTOR', 'BAAK')
) AS r(building_code, code, name, floor, room_type, qr_code_slug)
JOIN buildings b ON b.code = r.building_code
WHERE TRUE
ON CONFLICT (code) DO NOTHING;

-- PC Lab Komputer 1: LAB1-PC-01 sampai LAB1-PC-20, slug QR LAB1-PC01 sampai LAB1-PC20.
INSERT INTO assets (room_id, asset_code, name, asset_type, specs, qr_code_slug)
SELECT r.id,
       'LAB1-PC-' || LPAD(n::text, 2, '0'),
       'PC Praktikum ' || LPAD(n::text, 2, '0'),
       'PC',
       'Core i5, RAM 16GB, SSD 512GB',
       'LAB1-PC' || LPAD(n::text, 2, '0')
FROM rooms r
CROSS JOIN generate_series(1, 20) AS n
WHERE r.code = 'LAB-KOM-1'
ON CONFLICT (asset_code) DO NOTHING;

-- PC Lab Komputer 2: LAB2-PC-01 sampai LAB2-PC-20, slug QR LAB2-PC01 sampai LAB2-PC20.
INSERT INTO assets (room_id, asset_code, name, asset_type, specs, qr_code_slug)
SELECT r.id,
       'LAB2-PC-' || LPAD(n::text, 2, '0'),
       'PC Praktikum ' || LPAD(n::text, 2, '0'),
       'PC',
       'Core i5, RAM 16GB, SSD 512GB',
       'LAB2-PC' || LPAD(n::text, 2, '0')
FROM rooms r
CROSS JOIN generate_series(1, 20) AS n
WHERE r.code = 'LAB-KOM-2'
ON CONFLICT (asset_code) DO NOTHING;

INSERT INTO assets (room_id, asset_code, name, asset_type, specs, qr_code_slug)
SELECT r.id, a.asset_code, a.name, a.asset_type, a.specs, a.qr_code_slug
FROM (VALUES
  ('LAB-KOM-1', 'LAB1-PRJ-01', 'Proyektor Lab Komputer 1', 'PROYEKTOR', 'Full HD, 3600 lumens', 'LAB1-PRJ01'),
  ('LAB-KOM-1', 'LAB1-AC-01', 'AC Lab Komputer 1', 'AC', 'Split 1.5 PK', 'LAB1-AC01'),
  ('LAB-KOM-1', 'LAB1-AP-01', 'Access Point Lab Komputer 1', 'ROUTER', 'Wi-Fi 6, ceiling mount', 'LAB1-AP01'),
  ('LAB-KOM-2', 'LAB2-PRJ-01', 'Proyektor Lab Komputer 2', 'PROYEKTOR', 'Full HD, 3600 lumens', 'LAB2-PRJ01'),
  ('LAB-KOM-2', 'LAB2-AC-01', 'AC Lab Komputer 2', 'AC', 'Split 1.5 PK', 'LAB2-AC01'),
  ('LAB-KOM-2', 'LAB2-AP-01', 'Access Point Lab Komputer 2', 'ROUTER', 'Wi-Fi 6, ceiling mount', 'LAB2-AP01'),
  ('R-101', 'R101-PRJ-01', 'Proyektor Ruang Kelas 101', 'PROYEKTOR', 'Full HD, 3600 lumens', 'R101-PRJ01'),
  ('R-101', 'R101-AC-01', 'AC Ruang Kelas 101', 'AC', 'Split 1.5 PK', 'R101-AC01'),
  ('R-201', 'R201-PRJ-01', 'Proyektor Ruang Kelas 201', 'PROYEKTOR', 'Full HD, 3600 lumens', 'R201-PRJ01'),
  ('AULA-A', 'AULAA-AC-01', 'AC Aula Gedung A', 'AC', 'Cassette 3 PK', 'AULAA-AC01')
) AS a(room_code, asset_code, name, asset_type, specs, qr_code_slug)
JOIN rooms r ON r.code = a.room_code
WHERE TRUE
ON CONFLICT (asset_code) DO NOTHING;

INSERT INTO users (full_name, email, password_hash, role, division_id, nim_or_nip)
VALUES
  (
    'Admin UMB-Care',
    'admin@umbcare.local',
    crypt('UMBCare2027!', gen_salt('bf')),
    'ADMIN',
    NULL,
    NULL
  ),
  (
    'Teknisi IT & Lab Komputer',
    'teknisi.it@umbcare.local',
    crypt('UMBCare2027!', gen_salt('bf')),
    'TEKNISI',
    (SELECT id FROM divisions WHERE name = 'IT & Lab Komputer'),
    'NIP-IT-01'
  ),
  (
    'Teknisi Jaringan & Wi-Fi',
    'teknisi.jaringan@umbcare.local',
    crypt('UMBCare2027!', gen_salt('bf')),
    'TEKNISI',
    (SELECT id FROM divisions WHERE name = 'Jaringan & Wi-Fi'),
    'NIP-JAR-01'
  ),
  (
    'Teknisi Sarana & Prasarana',
    'teknisi.sarpras@umbcare.local',
    crypt('UMBCare2027!', gen_salt('bf')),
    'TEKNISI',
    (SELECT id FROM divisions WHERE name = 'Sarana & Prasarana'),
    'NIP-SRP-01'
  ),
  (
    'Petugas Kebersihan & Sanitasi',
    'teknisi.kebersihan@umbcare.local',
    crypt('UMBCare2027!', gen_salt('bf')),
    'TEKNISI',
    (SELECT id FROM divisions WHERE name = 'Kebersihan & Sanitasi'),
    'NIP-KBS-01'
  ),
  (
    'Pelapor Demo',
    'mahasiswa@umbcare.local',
    crypt('UMBCare2027!', gen_salt('bf')),
    'PELAPOR',
    NULL,
    '2027010001'
  )
ON CONFLICT (email) DO NOTHING;

COMMIT;
