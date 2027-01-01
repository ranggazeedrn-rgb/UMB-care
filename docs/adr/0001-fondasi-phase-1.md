# ADR 0001: Fondasi Phase 1 (routing hash, lapisan data, seed)

- Status: diterima
- Tanggal: 2027-01-01
- Konteks: Phase 1 UMB-Care, sebelum halaman `/lapor` dan `/cek-tiket` dibangun.

## Keputusan

### 1. Registry routing hash di `config/navigation.ts`

Hash PRD (`#kategori`, `#menunggu`, `#detail`, `#ringkasan`, dan seterusnya) disimpan sebagai satu-satunya sumber di `HASH_SECTIONS`. Modul murni `lib/hash-routing.ts` menormalkan dan memvalidasi hash; hook `useHashRoute` menyinkronkan state tab dengan `location.hash` lewat `hashchange` dan `popstate`; `HashTabs` membungkus `Tabs` shadcn.

Alasan: hash adalah kontrak eksternal dari PRD (tautan dari stiker QR, bookmark, dan navigasi tanpa reload). Menyimpannya di satu registry membuat validasi, label tab, dan tes unit tidak tersebar. Nilai asing atau encoding rusak jatuh ke fallback tab pertama tanpa error.

Konsekuensi: menambah tab berarti menambah entri di `HASH_SECTIONS`; tidak ada pengecekan tipe untuk anchor landing karena landing memakai anchor section biasa, bukan tab.

### 2. Drizzle sebagai skema TypeScript, SQL sebagai sumber migrasi

`db/migrations/0001_init.sql` adalah sumber kebenaran skema dan dijalankan langsung oleh `scripts/db-setup.ts`. `db/schema/*` (Drizzle) mencerminkan tabel yang sama untuk query bertipe dan untuk `drizzle-kit`.

Alasan: PRD menulis skema dalam SQL dengan enum, index, dan constraint yang ingin dipertahankan persis. Drizzle Kit dapat menghasilkan migrasi pembanding, jadi tes PGlite `tests/database.test.ts` menjalankan SQL asli lalu query Drizzle terhadap hasilnya. Ketidakcocokan nama kolom atau tipe akan membuat tes gagal.

Konsekuensi: perubahan skema wajib memperbarui file SQL dan schema Drizzle bersamaan.

### 3. `getDb()` lazy tanpa koneksi saat import

`db/index.ts` tidak membaca `DATABASE_URL` dan tidak membuat `Pool` sampai `getDb()` dipanggil. Bila env kosong, error yang dilempar menjelaskan langkah perbaikannya.

Alasan: `next build` dan halaman landing tidak boleh gagal hanya karena database belum dikonfigurasi. Tes memakai PGlite in-process sehingga tidak membutuhkan server Postgres.

Konsekuensi: kode server yang membutuhkan database harus memanggil `getDb()` di dalam handler, bukan di level modul.

### 4. Akun development berpassword tetap di seed

`db/seed.sql` membuat enam akun development dengan password `UMBCare2027!` yang di-hash `pgcrypto` bcrypt. Seed demo berada di file terpisah (`db/seed-demo.sql`) dan hanya dijalankan dengan flag `--demo` atau `npm run db:setup:demo`.

Alasan: Phase 2 butuh akun teknisi per divisi dan admin untuk menguji workspace. Memisahkan seed demo menjaga database produksi tetap hanya berisi master data. Password hanya untuk development dan wajib diganti sebelum dipakai di lingkungan nyata.

## Ditunda

- Autentikasi dan sesi (Phase berikutnya, belum ada di scope Phase 1).
- Penomoran tiket otomatis (`UMBC-YYYY-NNNN`) di database; helper `lib/ticket-code.ts` sudah tersedia, alokasi nomor berurutan menyusul bersama `/lapor`.
- Penyimpanan foto (Supabase Storage / Cloudinary / UploadThing) belum dipilih.
