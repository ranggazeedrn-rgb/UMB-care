# Product Requirements Document (PRD)
## UMB-Care — Helpdesk & Pengaduan Fasilitas Kampus (Universitas Mayasari Bakti)

---

## 1. Tujuan & Ruang Lingkup
**UMB-Care** adalah platform terpusat untuk melaporkan kerusakan fasilitas kampus—termasuk **IT & Lab Komputer (spesifik hingga nomor/kode PC)**, jaringan Wi-Fi, sarana prasarana umum, dan kebersihan—agar tiket tidak tercecer di grup WhatsApp, jelas penanggung jawabnya per divisi, dan mudah dipantau progresnya.

## 2. Role & Hak Akses
| Role | Akses & Kemampuan |
|---|---|
| **Pelapor (Mahasiswa / Dosen / Staf)** | Membuat tiket pengaduan (bisa lewat *scan* QR ruangan/PC), unggah foto bukti, melihat status & riwayat tiket milik sendiri, memberi *rating*/konfirmasi setelah selesai. *(Mendukung mode lapor cepat tanpa login dengan NIM/email kampus).* |
| **Teknisi / Laboran (Per Divisi)** | Melihat tiket yang di-assign ke divisinya (IT/Lab, Jaringan, Sarpras, Kebersihan), mengubah status tiket (`DIPROSES` → `MENUNGGU_SPAREPART` → `SELESAI`), dan menambahkan catatan teknis + foto hasil perbaikan. |
| **Admin / Koordinator** | Mengelola data master (gedung, ruangan, aset/nomor PC, kategori, divisi, akun teknisi), generate & cetak stiker QR Code per ruangan/PC, melihat *dashboard* analitik, dan melakukan eskalasi tiket. |

## 3. Alur Utama Sistem
1. **Pelaporan:** Pelapor memindai QR Code di meja PC (mis. `Lab 1 - PC 14`) atau memilih lokasi secara manual → memilih kategori → menulis deskripsi singkat + unggah foto → sistem menerbitkan **Kode Tiket** (contoh: `UMBC-2027-0012`).
2. **Auto-Routing:** Sistem otomatis mengarahkan tiket ke divisi sesuai kategori (mis. kategori *Hardware PC* → divisi *IT & Lab Komputer*).
3. **Penanganan:** Teknisi menerima tiket, mengubah status menjadi `DIPROSES`, dan mencatat tindakan perbaikan.
4. **Penyelesaian:** Teknisi mengunggah foto bukti selesai dan menutup tiket (`SELESAI`). Pelapor mendapat pembaruan status dan bisa memberi umpan balik.

## 4. Fitur Inti (MVP)
* **Manajemen Aset & QR Code:** Pendataan gedung, ruangan, hingga unit aset (PC, proyektor, AC) lengkap dengan *slug* QR Code unik yang otomatis mengisi form laporan (`/lapor?asset=LAB1-PC14`).
* **Smart Routing Kategori:** Pengelompokan kategori otomatis terhubung ke divisi penanggung jawab dan prioritas (`RENDAH`, `SEDANG`, `TINGGI`, `KRITIS`).
* **Pelacakan Status Tiket (Timeline):** Riwayat setiap perubahan status beserta nama petugas, waktu, dan catatan perbaikan.
* **Lacak Cepat (Cek Tiket):** Halaman `/cek-tiket` menggunakan kode tiket tanpa harus login untuk memeriksa progres.
* **Dashboard Analitik Admin:** Statistik tiket masuk per bulan, rata-rata waktu penyelesaian (MTTR), daftar ruangan/PC yang paling sering rusak, dan ekspor laporan (PDF/Excel).

## 5. Tech Stack yang Direkomendasikan
* **Frontend & Backend:** Next.js (App Router), TypeScript, Tailwind CSS
* **Database:** PostgreSQL (Neon / Supabase)
* **ORM (Opsional):** Prisma atau Drizzle ORM
* **Storage Foto:** Supabase Storage / Cloudinary / UploadThing
* **QR Code:** `qrcode.react` atau `qrcode`

## 6. Arsitektur Halaman & Routing Hash (Next.js App Router)

### A. Route Utama
* `/` — Landing page **UMB-Care** + tombol **Buat Laporan** & **Cek Status Tiket**.
* `/lapor` — Form pengaduan (mendukung *query params* `?room=...&asset=...` dari QR Code).
* `/cek-tiket/[kode]` — Detail status dan *timeline* perbaikan tiket.
* `/teknisi` — *Workspace* teknisi (daftar tiket divisi, filter prioritas, update status & unggah foto selesai).
* `/admin` — Dashboard statistik, manajemen tiket, master **Gedung / Ruangan / Aset PC**, serta **Generator Stiker QR Code**.

### B. Routing Hash (`#`)
Digunakan untuk navigasi cepat (*anchor link* / perpindahan tab) langsung ke bagian atau tab tertentu tanpa *reload* halaman:

* **Landing Page (`/`)**
  * `/#kategori` — Bagian daftar kategori layanan (IT & Lab Komputer, Jaringan, Sarpras, Kebersihan).
  * `/#alur-lapor` — Panduan singkat alur pelaporan hingga tiket selesai.
  * `/#cek-tiket` — Kotak pencarian cepat status tiket berdasarkan kode (`UMBC-2027-XXXX`).
  * `/#faq` — Pertanyaan umum seputar pelaporan fasilitas kampus.
* **Detail Tiket (`/cek-tiket/[kode]`)**
  * `/cek-tiket/[kode]#detail` — Informasi lokasi, aset/nomor PC, dan foto awal laporan.
  * `/cek-tiket/[kode]#timeline` — Riwayat perubahan status dan catatan teknisi.
  * `/cek-tiket/[kode]#feedback` — Form penilaian (*rating*) dan ulasan pelapor setelah status `SELESAI`.
* **Workspace Teknisi (`/teknisi`)**
  * `/teknisi#menunggu` — Tab tiket baru yang belum ditangani.
  * `/teknisi#diproses` — Tab tiket yang sedang dikerjakan.
  * `/teknisi#menunggu-sparepart` — Tab tiket yang tertunda karena komponen/alat.
  * `/teknisi#selesai` — Tab riwayat tiket yang sudah ditutup.
* **Dashboard Admin (`/admin`)**
  * `/admin#ringkasan` — Statistik tiket, grafik bulanan, dan rata-rata waktu penyelesaian (MTTR).
  * `/admin#tiket` — Tabel manajemen seluruh tiket & eskalasi.
  * `/admin#ruangan` — Master data gedung & ruangan.
  * `/admin#aset` — Master data aset & nomor PC di Lab Komputer.
  * `/admin#qr-generator` — Pembuatan dan cetak stiker QR Code per ruangan/PC.

---

## 7. Skema Database PostgreSQL

```sql
-- Aktifkan ekstensi UUID jika belum aktif
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ENUM untuk konsistensi data
CREATE TYPE user_role AS ENUM ('PELAPOR', 'TEKNISI', 'ADMIN');
CREATE TYPE ticket_priority AS ENUM ('RENDAH', 'SEDANG', 'TINGGI', 'KRITIS');
CREATE TYPE ticket_status AS ENUM (
  'MENUNGGU',
  'DIPROSES',
  'MENUNGGU_SPAREPART',
  'SELESAI',
  'DITOLAK'
);
CREATE TYPE asset_status AS ENUM ('AKTIF', 'RUSAK', 'PERBAIKAN', 'NONAKTIF');

-- 1. Divisi Penanggung Jawab (IT/Lab, Jaringan, Sarpras, Kebersihan)
CREATE TABLE divisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Pengguna (Pelapor, Teknisi, Admin)
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'PELAPOR',
  division_id UUID REFERENCES divisions(id) ON DELETE SET NULL, -- terisi jika role = TEKNISI
  nim_or_nip VARCHAR(50),
  phone VARCHAR(30),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Gedung Kampus
CREATE TABLE buildings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(20) NOT NULL UNIQUE, -- contoh: 'GD-A', 'GD-B'
  name VARCHAR(120) NOT NULL,
  floors INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Ruangan (Kelas, Lab Komputer, Aula, Toilet, dll.)
CREATE TABLE rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  code VARCHAR(30) NOT NULL UNIQUE, -- contoh: 'LAB-KOM-1', 'R-201'
  name VARCHAR(120) NOT NULL,
  floor INT NOT NULL DEFAULT 1,
  room_type VARCHAR(50) NOT NULL, -- 'LAB_KOMPUTER', 'KELAS', 'KANTOR', 'UMUM'
  qr_code_slug VARCHAR(100) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Aset / Unit Spesifik (Nomor PC di Lab, Proyektor, AC, AP Wi-Fi)
CREATE TABLE assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  asset_code VARCHAR(50) NOT NULL UNIQUE, -- contoh: 'LAB1-PC-14', 'LAB1-PRJ-01'
  name VARCHAR(120) NOT NULL,             -- contoh: 'PC Praktikum 14'
  asset_type VARCHAR(50) NOT NULL,        -- 'PC', 'PROYEKTOR', 'AC', 'ROUTER', 'FURNITURE'
  specs TEXT,                             -- contoh: 'Core i5, RAM 16GB, SSD 512GB'
  qr_code_slug VARCHAR(100) NOT NULL UNIQUE,
  status asset_status NOT NULL DEFAULT 'AKTIF',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Kategori Masalah (terhubung ke Divisi untuk Auto-Routing)
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  division_id UUID NOT NULL REFERENCES divisions(id) ON DELETE RESTRICT,
  name VARCHAR(100) NOT NULL UNIQUE,      -- contoh: 'Hardware PC Lab', 'Software Praktikum', 'Wi-Fi & LAN'
  default_priority ticket_priority NOT NULL DEFAULT 'SEDANG',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Tiket Pengaduan
CREATE TABLE tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_code VARCHAR(30) NOT NULL UNIQUE, -- contoh: 'UMBC-2027-0001'
  reporter_id UUID REFERENCES users(id) ON DELETE SET NULL,
  reporter_name VARCHAR(150) NOT NULL,     -- tetap tersimpan walau lapor tanpa login
  reporter_contact VARCHAR(100),           -- email atau WhatsApp untuk notifikasi

  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  division_id UUID NOT NULL REFERENCES divisions(id) ON DELETE RESTRICT,
  assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,

  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  asset_id UUID REFERENCES assets(id) ON DELETE SET NULL, -- NULL jika keluhan umum ruangan

  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  photo_url TEXT,
  priority ticket_priority NOT NULL DEFAULT 'SEDANG',
  status ticket_status NOT NULL DEFAULT 'MENUNGGU',

  resolution_note TEXT,
  resolution_photo_url TEXT,
  rating SMALLINT CHECK (rating BETWEEN 1 AND 5),
  feedback TEXT,

  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Log Riwayat Perubahan Status Tiket (Timeline)
CREATE TABLE ticket_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_name VARCHAR(150) NOT NULL,
  previous_status ticket_status,
  new_status ticket_status NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index untuk mempercepat filter dashboard & pencarian tiket
CREATE INDEX idx_tickets_status ON tickets(status);
CREATE INDEX idx_tickets_division ON tickets(division_id);
CREATE INDEX idx_tickets_room ON tickets(room_id);
CREATE INDEX idx_tickets_asset ON tickets(asset_id);
CREATE INDEX idx_tickets_created_at ON tickets(created_at DESC);
CREATE INDEX idx_assets_room ON assets(room_id);
```

## 8. Contoh Data Awal (Seed Data)

```sql
INSERT INTO divisions (name, description) VALUES
  ('IT & Lab Komputer', 'Menangani kerusakan PC, monitor, keyboard, mouse, dan software praktikum'),
  ('Jaringan & Wi-Fi', 'Menangani router, access point, dan kabel LAN'),
  ('Sarana & Prasarana', 'Menangani AC, lampu, kursi, meja, pintu, dan kebocoran'),
  ('Kebersihan & Sanitasi', 'Menangani kebersihan ruangan dan toilet');

-- Contoh kategori untuk auto-routing
INSERT INTO categories (division_id, name, default_priority)
SELECT id, 'Hardware PC / Monitor', 'TINGGI' FROM divisions WHERE name = 'IT & Lab Komputer';

INSERT INTO categories (division_id, name, default_priority)
SELECT id, 'Software / OS Praktikum', 'SEDANG' FROM divisions WHERE name = 'IT & Lab Komputer';

INSERT INTO categories (division_id, name, default_priority)
SELECT id, 'Jaringan Wi-Fi & LAN', 'TINGGI' FROM divisions WHERE name = 'Jaringan & Wi-Fi';
```