# UMB-Care

![Mockup UMB-Care di ponsel](public/mockup-readme.jpg)

Helpdesk dan pelaporan fasilitas kampus Universitas Mayasari Bakti.
Acuan produk ada di `PRD & Skema Database UMB-Care.md`, arah visual di
`DESIGN.md`, dan istilah domain di `GLOSSARY.md`.

Status: Phase 3 (landing minimalis, form laporan `/lapor` ruangan-first
dengan prefill QR, scan QR PC in-app, auto-routing kategori ke divisi, dan
lapisan anti-iseng; cek tiket `/cek-tiket/[kode]`; label QR siap cetak di
`/qr`; login petugas `/login`; workspace teknisi `/teknisi`; dashboard
admin `/admin` dengan ringkasan, tiket + label triage, CRUD master
gedung/ruangan/aset, dan QR generator).

Denah resmi: 1 gedung (Gedung Utama Universitas Mayasari Bakti, 2 lantai),
10 ruangan/area aktif — lantai 2: Lab Komputer 208, Lab Komputer 209,
Ruang Server, Ruang Marketing, Ruang Dekan Fakultas Informatika; lantai 1:
Lobi Utama, Koridor Lantai 1, Ruang Kelas 101, Perpustakaan, Toilet
Lantai 1 — dan 40 PC praktikum (20 per lab, `LAB208-PC-01..20` dan
`LAB209-PC-01..20`). Slug QR sama dengan kode, mis.
`/lapor?room=LAB-208` dan `/lapor?asset=LAB208-PC-01`.

## Menjalankan lokal

```bash
npm install
npm run dev
```

Buka http://localhost:3000. Build dan landing tidak membutuhkan database;
tanpa `DATABASE_URL`, form laporan dan cek tiket menampilkan keadaan belum
tersedia secara jujur.

## Database

Salin `.env.example` menjadi `.env.local`, lalu isi `DATABASE_URL` dengan
connection string PostgreSQL (Neon, Supabase, atau lokal).

```bash
npm run db:setup        # migrasi 0001 + 0002 (triage) + 0003 (terdampak) + seed
npm run db:setup:demo   # sama, ditambah akun dan tiket demo (development saja)
npm run db:setup:seed-only
npm run db:studio
```

`db/seed.sql` hanya berisi master data (divisi, kategori, gedung, ruangan,
aset) dan aman dijalankan ulang: master denah resmi di-upsert by code,
sedangkan master lama generik dinonaktifkan (`is_active=false`, migrasi
`0003_affected_count.sql`), bukan dihapus, agar riwayat tiket lama utuh.
Seed wajib dijalankan setelah migrasi 0003. Akun
demo berpassword tetap hanya ada di `db/seed-demo.sql`; jangan jalankan
seed demo ke database produksi.

## Akun petugas pertama

Login petugas membutuhkan `DATABASE_URL` dan `AUTH_SECRET` (minimal 32
karakter acak, lihat `.env.example`). Tidak ada akun/password default di
production. Buat akun admin pertama dengan script opt-in berikut; password
dibaca dari env agar tidak tertulis di riwayat shell:

```bash
STAFF_PASSWORD='password-kuat-minimal-10-karakter' npm run db:create-staff -- \
  --email admin@umb.ac.id --name "Nama Admin" --role ADMIN

STAFF_PASSWORD='password-kuat-minimal-10-karakter' npm run db:create-staff -- \
  --email teknisi@umb.ac.id --name "Nama Teknisi" --role TEKNISI \
  --division "IT & Lab Komputer"
```

Hash password akun baru memakai scrypt. Akun demo lama (bcrypt pgcrypto di
`db/seed-demo.sql`) tetap bisa login di development, tetapi seed demo jangan
pernah dijalankan ke database produksi.

## Anti-iseng dan triage

Form `/lapor` tetap tanpa login dan ruangan-first: pilih lantai lalu
ruangan (gedung otomatis), di lab pindai QR PC dengan kamera in-app atau
pilih nomor PC manual. Dilindungi honeypot anti-bot, rate limit maksimal
3 laporan berhasil per 15 menit per IP + kontak pelapor, deteksi tiket
duplikat aktif pada ruangan/aset yang sama, dan validasi deskripsi
minimal. Bila tiket aktif sudah ada di lokasi itu, banner menawarkan
"Saya juga mengalami ini (+1)": `affected_count` naik atomik sekali per
perangkat (cookie anonim httpOnly + rate limit IP, tanpa log timeline
agar tidak spam) dan jumlah "N terdampak" tampil di cek tiket serta
workspace teknisi/admin; pelapor dengan masalah berbeda tetap boleh
melanjutkan laporan baru secara eksplisit. Rate limiter berjalan dalam memori proses, jadi di
serverless batasnya per-instance, bukan global — cukup untuk meredam iseng
sederhana; ganti penyimpanannya ke Redis bila butuh batas global.

Setiap tiket dinilai modul `lib/triage.ts` (rule-based, modular untuk nanti
disambungkan ke LLM): label `VALID` / `PERLU_CEK` / `INDIKASI_TES`, alasan
singkat, dan saran prioritas untuk kata darurat (korslet, asap, bocor
parah, dst.) tersimpan di kolom triage (migrasi `0002_triage.sql`) dan
tampil di `/admin#tiket`. Triage tidak pernah menolak, menghapus, atau
mengubah tiket secara otomatis; keputusan akhir tetap di tangan admin.

## Foto bukti dan label QR

Foto bukti diunggah ke Supabase Storage bila `SUPABASE_URL`,
`SUPABASE_SERVICE_ROLE_KEY`, dan `SUPABASE_STORAGE_BUCKET` terisi (lihat
`.env.example`). Bucket harus **privat** dan tidak menerima upload anonim
langsung: database hanya menyimpan path object internal dan foto disajikan
ke browser lewat proxy server `/api/tickets/[kode]/photo` memakai service
role key, jadi URL storage tidak pernah terekspos. Tanpa konfigurasi itu,
laporan dengan foto ditolak dengan pesan jelas dan laporan tanpa foto tetap
bisa dikirim.

Label QR ruangan dan aset ada di `/qr`, siap cetak di latar putih. Tetapkan
`NEXT_PUBLIC_APP_URL` ke domain resmi sebelum mencetak stiker permanen agar
QR tidak mengarah ke alamat sementara.

Skema SQL di `db/migrations/` adalah sumber kebenaran migrasi dan schema
Drizzle di `db/schema/` mencerminkannya untuk query bertipe. Jurnal
drizzle-kit belum dibuat, jadi jangan menjalankan `drizzle-kit generate`
atau `push` sebelum baseline jurnal disiapkan.

## Verifikasi

```bash
npm run typecheck
npm run lint
npm test
npm run check:contrast
npm run build
```

Tes database memakai PGlite in-process, jadi tidak butuh server PostgreSQL.
