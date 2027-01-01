-- Data demo opsional untuk development dan pengujian dashboard.
-- Berisi 6 akun demo dan 7 tiket contoh lintas status, prioritas, dan bulan.
-- Jalankan setelah db/seed.sql, hanya lewat flag --demo.
--
-- PERINGATAN: akun demo di bawah memakai password tetap yang tertulis di
-- repo (UMBCare2027!, hash bcrypt cost 12 via pgcrypto). JANGAN jalankan
-- file ini ke database produksi atau yang bisa diakses publik. Bila pernah
-- terlanjur, segera ganti password atau nonaktifkan keenam akun demo.
-- Nama pelapor dan isi tiket adalah data fiktif untuk demo, bukan laporan nyata.

BEGIN;

INSERT INTO users (full_name, email, password_hash, role, division_id, nim_or_nip)
VALUES
  (
    'Admin UMB-Care',
    'admin@umbcare.local',
    crypt('UMBCare2027!', gen_salt('bf', 12)),
    'ADMIN',
    NULL,
    NULL
  ),
  (
    'Teknisi IT & Lab Komputer',
    'teknisi.it@umbcare.local',
    crypt('UMBCare2027!', gen_salt('bf', 12)),
    'TEKNISI',
    (SELECT id FROM divisions WHERE name = 'IT & Lab Komputer'),
    'NIP-IT-01'
  ),
  (
    'Teknisi Jaringan & Wi-Fi',
    'teknisi.jaringan@umbcare.local',
    crypt('UMBCare2027!', gen_salt('bf', 12)),
    'TEKNISI',
    (SELECT id FROM divisions WHERE name = 'Jaringan & Wi-Fi'),
    'NIP-JAR-01'
  ),
  (
    'Teknisi Sarana & Prasarana',
    'teknisi.sarpras@umbcare.local',
    crypt('UMBCare2027!', gen_salt('bf', 12)),
    'TEKNISI',
    (SELECT id FROM divisions WHERE name = 'Sarana & Prasarana'),
    'NIP-SRP-01'
  ),
  (
    'Petugas Kebersihan & Sanitasi',
    'teknisi.kebersihan@umbcare.local',
    crypt('UMBCare2027!', gen_salt('bf', 12)),
    'TEKNISI',
    (SELECT id FROM divisions WHERE name = 'Kebersihan & Sanitasi'),
    'NIP-KBS-01'
  ),
  (
    'Pelapor Demo',
    'mahasiswa@umbcare.local',
    crypt('UMBCare2027!', gen_salt('bf', 12)),
    'PELAPOR',
    NULL,
    '2027010001'
  )
ON CONFLICT (email) DO NOTHING;



INSERT INTO tickets (
  ticket_code, reporter_name, reporter_contact,
  category_id, division_id, assigned_to,
  room_id, asset_id,
  title, description, photo_url, priority, status,
  resolution_note, resolution_photo_url, rating, feedback,
  resolved_at, created_at, updated_at
)
SELECT
  v.ticket_code,
  v.reporter_name,
  v.reporter_contact,
  c.id,
  c.division_id,
  assignee.id,
  r.id,
  a.id,
  v.title,
  v.description,
  NULL,
  v.priority::ticket_priority,
  v.status::ticket_status,
  v.resolution_note,
  NULL,
  v.rating::smallint,
  v.feedback,
  v.resolved_at::timestamptz,
  v.created_at::timestamptz,
  v.updated_at::timestamptz
FROM (VALUES
  (
    'UMBC-2026-0001', 'Rani Puspita', 'rani.puspita@student.umbcare.local',
    'Hardware PC / Monitor', 'LAB-208', 'LAB208-PC-14', 'teknisi.it@umbcare.local',
    'PC 14 tidak mau menyala',
    'PC di meja 14 tidak menyala saat dipakai praktikum. Lampu monitor juga tidak ada reaksi.',
    'TINGGI', 'SELESAI',
    'RAM kotor, dibersihkan lalu diuji ulang dengan dua kali restart.',
    5, 'Cepat, PC sudah bisa dipakai praktikum siang.',
    '2026-11-04 10:40:00+07', '2026-11-04 08:14:00+07', '2026-11-04 10:40:00+07'
  ),
  (
    'UMBC-2026-0002', 'Dosen Pengampu', 'dosen@umbcare.local',
    'Jaringan Wi-Fi & LAN', 'LAB-209', NULL, 'teknisi.jaringan@umbcare.local',
    'Wi-Fi lantai 2 sering putus',
    'Koneksi Wi-Fi di Lab Komputer 209 putus bergantian selama dua hari, terutama saat jam kuliah.',
    'TINGGI', 'SELESAI',
    'Access point lantai 2 diganti dan dikonfigurasi ulang.',
    4, 'Sudah stabil, hanya sempat menunggu jadwal pengecekan.',
    '2026-11-19 09:30:00+07', '2026-11-18 13:05:00+07', '2026-11-19 09:30:00+07'
  ),
  (
    'UMBC-2026-0003', 'Bima Prakoso', 'bima.prakoso@student.umbcare.local',
    'Listrik, Lampu & Stopkontak', 'LAB-208', NULL, 'teknisi.sarpras@umbcare.local',
    'Stopkontak meja baris belakang berbau gosong',
    'Stopkontak di baris belakang Lab Komputer 208 berbau gosong dan terasa panas. Belum dipakai setelah diketahui.',
    'KRITIS', 'SELESAI',
    'Stopkontak longgar diganti dan jalur kabel dicek.',
    5, 'Langsung ditangani hari itu juga.',
    '2026-11-25 08:05:00+07', '2026-11-25 07:10:00+07', '2026-11-25 08:05:00+07'
  ),
  (
    'UMBC-2026-0004', 'Bima Prakoso', 'bima.prakoso@student.umbcare.local',
    'AC & Ventilasi', 'LAB-209', NULL, 'teknisi.sarpras@umbcare.local',
    'AC Lab Komputer 209 tidak dingin',
    'AC menyala tetapi udara yang keluar tidak dingin sejak Senin. Ruangan terasa panas saat praktikum siang.',
    'SEDANG', 'DIPROSES',
    NULL::text,
    NULL::smallint, NULL::text,
    NULL::timestamptz, '2026-12-02 09:20:00+07', '2026-12-02 10:05:00+07'
  ),
  (
    'UMBC-2026-0005', 'Sari Wulandari', 'sari.wulandari@umbcare.local',
    'Proyektor & Perangkat Kelas', 'KELAS-101', NULL, 'teknisi.sarpras@umbcare.local',
    'Proyektor Ruang Kelas 101 menampilkan warna hijau',
    'Seluruh gambar dari proyektor Ruang Kelas 101 berwarna hijau dan garis vertikal muncul di sisi kanan.',
    'SEDANG', 'MENUNGGU_SPAREPART',
    NULL::text,
    NULL::smallint, NULL::text,
    NULL::timestamptz, '2026-12-09 11:15:00+07', '2026-12-10 08:40:00+07'
  ),
  (
    'UMBC-2026-0006', 'Dewi Lestari', 'dewi.lestari@student.umbcare.local',
    'Listrik, Lampu & Stopkontak', 'KELAS-101', NULL, 'teknisi.sarpras@umbcare.local',
    'Lampu Ruang Kelas 101 mati',
    'Dua lampu di sisi depan Ruang Kelas 101 mati sejak kemarin.',
    'TINGGI', 'DITOLAK',
    'Sudah tercatat pada laporan lain untuk ruangan yang sama. Tiket ini ditutup sebagai duplikat.',
    NULL::smallint, NULL::text,
    NULL::timestamptz, '2026-12-15 08:30:00+07', '2026-12-15 09:10:00+07'
  ),
  (
    'UMBC-2027-0001', 'Fajar Nugroho', 'fajar.nugroho@student.umbcare.local',
    'Toilet & Sanitasi', 'TOILET-L1', NULL, NULL,
    'Toilet lantai 1 mampet',
    'Air di kloset kedua tidak mau turun dan mulai meluap ke lantai.',
    'SEDANG', 'MENUNGGU',
    NULL::text,
    NULL::smallint, NULL::text,
    NULL::timestamptz, '2027-01-01 07:45:00+07', '2027-01-01 07:45:00+07'
  )
) AS v(
  ticket_code, reporter_name, reporter_contact,
  category_name, room_code, asset_code, assignee_email,
  title, description, priority, status,
  resolution_note, rating, feedback,
  resolved_at, created_at, updated_at
)
JOIN categories c ON c.name = v.category_name
JOIN rooms r ON r.code = v.room_code
LEFT JOIN assets a ON a.asset_code = v.asset_code
LEFT JOIN users assignee ON assignee.email = v.assignee_email
WHERE TRUE
ON CONFLICT (ticket_code) DO NOTHING;

INSERT INTO ticket_logs (ticket_id, actor_id, actor_name, previous_status, new_status, note, created_at)
SELECT
  t.id,
  u.id,
  l.actor_name,
  l.previous_status::ticket_status,
  l.new_status::ticket_status,
  l.note,
  l.created_at::timestamptz
FROM (VALUES
  ('UMBC-2026-0001', 'Rani Puspita', NULL, NULL, 'MENUNGGU', 'Tiket dibuat lewat form laporan.', '2026-11-04 08:14:00+07'),
  ('UMBC-2026-0001', 'Teknisi IT & Lab Komputer', 'teknisi.it@umbcare.local', 'MENUNGGU', 'DIPROSES', 'Menerima tiket dan mengecek unit PC 14.', '2026-11-04 08:35:00+07'),
  ('UMBC-2026-0001', 'Teknisi IT & Lab Komputer', 'teknisi.it@umbcare.local', 'DIPROSES', 'SELESAI', 'RAM dibersihkan, PC menyala normal.', '2026-11-04 10:40:00+07'),

  ('UMBC-2026-0002', 'Dosen Pengampu', NULL, NULL, 'MENUNGGU', 'Tiket dibuat lewat form laporan.', '2026-11-18 13:05:00+07'),
  ('UMBC-2026-0002', 'Teknisi Jaringan & Wi-Fi', 'teknisi.jaringan@umbcare.local', 'MENUNGGU', 'DIPROSES', 'Mengecek sinyal dan log access point lantai 2.', '2026-11-18 15:20:00+07'),
  ('UMBC-2026-0002', 'Teknisi Jaringan & Wi-Fi', 'teknisi.jaringan@umbcare.local', 'DIPROSES', 'MENUNGGU_SPAREPART', 'Menunggu unit access point pengganti.', '2026-11-18 16:10:00+07'),
  ('UMBC-2026-0002', 'Teknisi Jaringan & Wi-Fi', 'teknisi.jaringan@umbcare.local', 'MENUNGGU_SPAREPART', 'SELESAI', 'Access point diganti, sinyal stabil di Lab Komputer 209.', '2026-11-19 09:30:00+07'),

  ('UMBC-2026-0003', 'Bima Prakoso', NULL, NULL, 'MENUNGGU', 'Tiket dibuat lewat form laporan.', '2026-11-25 07:10:00+07'),
  ('UMBC-2026-0003', 'Teknisi Sarana & Prasarana', 'teknisi.sarpras@umbcare.local', 'MENUNGGU', 'DIPROSES', 'Stopkontak diisolasi sementara.', '2026-11-25 07:25:00+07'),
  ('UMBC-2026-0003', 'Teknisi Sarana & Prasarana', 'teknisi.sarpras@umbcare.local', 'DIPROSES', 'SELESAI', 'Stopkontak diganti, jalur kabel aman.', '2026-11-25 08:05:00+07'),

  ('UMBC-2026-0004', 'Bima Prakoso', NULL, NULL, 'MENUNGGU', 'Tiket dibuat lewat form laporan.', '2026-12-02 09:20:00+07'),
  ('UMBC-2026-0004', 'Teknisi Sarana & Prasarana', 'teknisi.sarpras@umbcare.local', 'MENUNGGU', 'DIPROSES', 'Pengecekan tekanan freon dijadwalkan minggu ini.', '2026-12-02 10:05:00+07'),

  ('UMBC-2026-0005', 'Sari Wulandari', NULL, NULL, 'MENUNGGU', 'Tiket dibuat lewat form laporan.', '2026-12-09 11:15:00+07'),
  ('UMBC-2026-0005', 'Teknisi Sarana & Prasarana', 'teknisi.sarpras@umbcare.local', 'MENUNGGU', 'DIPROSES', 'Panel LCD proyektor perlu diganti.', '2026-12-09 13:30:00+07'),
  ('UMBC-2026-0005', 'Teknisi Sarana & Prasarana', 'teknisi.sarpras@umbcare.local', 'DIPROSES', 'MENUNGGU_SPAREPART', 'Menunggu unit proyektor pengganti dari gudang.', '2026-12-10 08:40:00+07'),

  ('UMBC-2026-0006', 'Dewi Lestari', NULL, NULL, 'MENUNGGU', 'Tiket dibuat lewat form laporan.', '2026-12-15 08:30:00+07'),
  ('UMBC-2026-0006', 'Admin UMB-Care', 'admin@umbcare.local', 'MENUNGGU', 'DITOLAK', 'Duplikat laporan lampu Ruang Kelas 101 yang sudah masuk. Pantau tiket utama.', '2026-12-15 09:10:00+07'),

  ('UMBC-2027-0001', 'Fajar Nugroho', NULL, NULL, 'MENUNGGU', 'Tiket dibuat lewat mode lapor cepat.', '2027-01-01 07:45:00+07')
) AS l(ticket_code, actor_name, actor_email, previous_status, new_status, note, created_at)
JOIN tickets t ON t.ticket_code = l.ticket_code
LEFT JOIN users u ON u.email = l.actor_email
WHERE TRUE
AND NOT EXISTS (
  SELECT 1
  FROM ticket_logs existing
  WHERE existing.ticket_id = t.id
    AND existing.new_status = l.new_status::ticket_status
    AND existing.created_at = l.created_at::timestamptz
)
ORDER BY l.created_at;

COMMIT;
