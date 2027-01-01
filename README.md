# UMB-Care

![Mockup UMB-Care di ponsel](public/mockup-readme.jpg)

Helpdesk dan pelaporan fasilitas kampus Universitas Mayasari Bakti.
Acuan produk ada di `PRD & Skema Database UMB-Care.md`, arah visual di
`DESIGN.md`, dan istilah domain di `GLOSSARY.md`.

Status: Phase 2 (landing dengan hash routing, form laporan `/lapor` dengan
prefill QR dan auto-routing kategori ke divisi, cek tiket
`/cek-tiket/[kode]` dengan tab detail/timeline/umpan balik, dan label QR
siap cetak di `/qr`). Workspace teknisi dan dashboard admin belum dibangun.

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
npm run db:setup        # migrasi 0001_init.sql + seed master data
npm run db:setup:demo   # sama, ditambah akun dan tiket demo (development saja)
npm run db:setup:seed-only
npm run db:studio
```

`db/seed.sql` hanya berisi master data (divisi, kategori, gedung, ruangan,
aset) dan aman dijalankan ulang tanpa menimpa data yang sudah ada. Akun
demo berpassword tetap hanya ada di `db/seed-demo.sql`; jangan jalankan
seed demo ke database produksi.

## Foto bukti dan label QR

Foto bukti diunggah ke Supabase Storage bila `SUPABASE_URL`,
`SUPABASE_SERVICE_ROLE_KEY`, dan `SUPABASE_STORAGE_BUCKET` terisi (lihat
`.env.example`). Bucket harus bisa dibaca publik dan tidak menerima upload
anonim langsung. Tanpa konfigurasi itu, laporan dengan foto ditolak dengan
pesan jelas dan laporan tanpa foto tetap bisa dikirim.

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
