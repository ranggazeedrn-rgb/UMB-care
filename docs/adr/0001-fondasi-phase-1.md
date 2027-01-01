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

### 4. Akun demo berpassword tetap hanya di seed demo opt-in

Enam akun demo (1 admin, 4 teknisi per divisi, 1 pelapor) dengan password tetap yang tertulis di repo hanya dibuat oleh `db/seed-demo.sql`, yang dijalankan lewat flag `--demo` atau `npm run db:setup:demo`. `db/seed.sql` hanya berisi master data, sehingga setup default tidak pernah menciptakan akun berpassword diketahui. Hash memakai `pgcrypto` bcrypt cost 12.

Alasan: Phase 2 butuh akun teknisi per divisi dan admin untuk menguji workspace, tetapi akun berpassword publik tidak boleh ikut terbuat di database produksi. File seed demo tidak boleh dijalankan ke database produksi; bila terlanjur, password keenam akun wajib diganti atau akunnya dinonaktifkan.

Catatan perubahan: keputusan awal menaruh akun ini di `db/seed.sql`; dipindahkan ke seed demo saat penuntasan Phase 1 setelah audit menemukan setup default akan menciptakan akun admin berpassword diketahui.

## Ditunda

- Autentikasi dan sesi (Phase berikutnya, belum ada di scope Phase 1).
- Penyimpanan foto (Supabase Storage / Cloudinary / UploadThing) belum dipilih.

## Pembaruan penuntasan Phase 1

- Penomoran tiket otomatis selesai di fondasi: `db/tickets.ts` (`insertTicketWithGeneratedCode`) mengalokasikan `UMBC-YYYY-NNNN` di dalam transaksi dengan `pg_advisory_xact_lock` per tahun, menghitung dari kode terbesar yang sudah ada, dan mengulang transaksi bila unique constraint `ticket_code` tetap tertabrak. Helper murni ada di `lib/ticket-code.ts`.
- Migrasi `0001_init.sql` aman dijalankan ulang agar `db:setup` bisa diulang; perubahan skema berikutnya tetap wajib lewat file migrasi baru, dan jurnal drizzle-kit belum dibuat, jadi jangan menjalankan `drizzle-kit generate`/`push` sebelum baseline jurnal disiapkan.
