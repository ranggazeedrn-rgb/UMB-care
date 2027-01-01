# UMB-Care

Helpdesk dan pelaporan fasilitas kampus Universitas Mayasari Bakti.
Acuan produk ada di `PRD & Skema Database UMB-Care.md`, arah visual di
`DESIGN.md`, dan istilah domain di `GLOSSARY.md`.

Status: fondasi Phase 1 (design token, skema database, seed, routing hash,
helper kode tiket). Halaman landing, buat laporan, dan cek tiket dibangun
pada tahap berikutnya.

## Menjalankan lokal

```bash
npm install
npm run dev
```

Buka http://localhost:3000. Build dan halaman fondasi tidak membutuhkan
database.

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
