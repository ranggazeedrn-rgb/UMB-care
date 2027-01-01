# Glosarium Domain UMB-Care

Istilah di bawah dipakai konsisten di kode, database, dan teks antarmuka. Sumber utama: `PRD & Skema Database UMB-Care.md`.

| Istilah | Arti di UMB-Care | Di kode |
|---|---|---|
| Pelapor | Mahasiswa, dosen, atau staf yang melaporkan kerusakan fasilitas. Bisa membuat tiket tanpa akun dengan mengisi nama dan kontak. | role `PELAPOR`, kolom `tickets.reporter_id` (opsional), `reporter_name`, `reporter_contact` |
| Teknisi / Laboran | Petugas per divisi yang menerima, mengerjakan, dan menutup tiket divisinya. | role `TEKNISI`, `users.division_id`, `tickets.assigned_to` |
| Admin / Koordinator | Pengelola data master, akun teknisi, stiker QR, dashboard, dan eskalasi tiket. | role `ADMIN` |
| Divisi | Unit penanggung jawab perbaikan. Ada empat: IT & Lab Komputer, Jaringan & Wi-Fi, Sarana & Prasarana, Kebersihan & Sanitasi. | tabel `divisions`, `tickets.division_id` |
| Kategori | Jenis masalah yang dipilih pelapor. Satu kategori terikat ke tepat satu divisi dan punya prioritas default. | tabel `categories`, `categories.division_id`, `default_priority` |
| Auto-routing | Penentuan divisi tiket secara otomatis dari kategori yang dipilih. Tidak ada pilihan divisi manual di form laporan. | `categories.division_id` disalin ke `tickets.division_id` saat tiket dibuat |
| Tiket | Satu laporan kerusakan beserta status, penugasan, dan riwayatnya. | tabel `tickets` |
| Kode tiket | Identitas publik tiket berformat `UMBC-YYYY-NNNN`, contoh `UMBC-2027-0012`. Dipakai pelapor untuk melacak tanpa login. | `tickets.ticket_code`, helper `lib/ticket-code.ts` |
| Mode lapor cepat | Pelaporan tanpa login dengan nama dan kontak kampus (NIM/email/WhatsApp). | `tickets.reporter_id` bernilai `NULL` |
| Status tiket | Posisi tiket dalam alur kerja: `MENUNGGU`, `DIPROSES`, `MENUNGGU_SPAREPART`, `SELESAI`, `DITOLAK`. | enum `ticket_status`, label di `types/domain.ts` |
| Prioritas | Tingkat urgensi tiket: `RENDAH`, `SEDANG`, `TINGGI`, `KRITIS`. Awalnya mengikuti prioritas default kategori. | enum `ticket_priority` |
| Log tiket | Satu baris riwayat perubahan status: aktor, status sebelum dan sesudah, catatan, waktu. Menyusun timeline tiket. | tabel `ticket_logs` |
| Timeline | Tampilan log tiket yang diurutkan menurut waktu di halaman detail tiket. | hash `#timeline` di `/cek-tiket/[kode]` |
| Umpan balik | Rating 1 sampai 5 dan ulasan pelapor setelah tiket `SELESAI`. | `tickets.rating`, `tickets.feedback`, hash `#feedback` |
| Gedung | Bangunan kampus, contoh `GD-A` Gedung A. | tabel `buildings` |
| Ruangan | Unit lokasi di dalam gedung, contoh `LAB-KOM-1` Lab Komputer 1 atau `R-201` Ruang Kelas 201. | tabel `rooms`, `qr_code_slug` |
| Aset | Unit spesifik di ruangan, contoh PC nomor 14 dengan `asset_code` `LAB1-PC-14`. Boleh kosong bila keluhan umum ruangan. | tabel `assets`, `tickets.asset_id` (opsional) |
| Slug QR | Kode pendek unik untuk stiker QR ruangan atau aset, contoh `LAB1-PC14`. Mengisi otomatis parameter `/lapor?asset=LAB1-PC14`. | `rooms.qr_code_slug`, `assets.qr_code_slug` |
| MTTR | Mean Time To Repair, rata-rata waktu dari tiket dibuat sampai `resolved_at`. Ditampilkan di dashboard admin. | hash `#ringkasan` di `/admin` |
| Workspace teknisi | Halaman `/teknisi` berisi tab per status untuk teknisi divisi. | hash `#menunggu`, `#diproses`, `#menunggu-sparepart`, `#selesai` |
| Dashboard admin | Halaman `/admin` untuk ringkasan, tiket, ruangan, aset, dan generator QR. | hash `#ringkasan`, `#tiket`, `#ruangan`, `#aset`, `#qr-generator` |

## Singkatan

- **UMB**: Universitas Mayasari Bakti.
- **Sarpras**: Sarana & Prasarana.
- **BAAK**: Biro Administrasi Akademik dan Kemahasiswaan (nama ruangan contoh di seed).
- **AP**: Access Point.
