# UMB-Care Design Direction

Dokumen ini adalah sumber arah visual untuk agen dan kontributor. Nilai teknisnya hidup di `app/globals.css`; dokumen ini menjelaskan alasannya.

## Design Read

Reading this as: landing dan workspace helpdesk fasilitas kampus untuk mahasiswa, dosen, staf, teknisi, dan admin, dengan bahasa visual monochrome yang mengambil kosakata dari signage kampus, label aset, dan tiket perbaikan, plus satu permukaan kaca sebagai fokus. Dial: **ENERGY 2 / RHYTHM 2 / MOTION 1**.

## Identitas

UMB-Care adalah alat kerja, bukan produk konsumen. Dunia visualnya adalah benda-benda fisik di kampus: stiker QR di meja PC, label aset `LAB1-PC-14`, dan kode tiket `UMBC-2027-0012`. Karena itu:

- Permukaan menggunakan tinta gelap dan kertas terang dengan satu keluarga abu-abu netral. Tidak ada warna dekoratif.
- Tipografi display grotesque yang lebar dan tegas mengangkat judul, seperti papan penunjuk arah. Isi memakai sans humanis yang tenang.
- Garis rambut, label aset dengan angka tabular, dan nomor urut hanya dipakai saat kontennya memang berurutan.
- Satu permukaan kaca di hero memperlihatkan "contoh tiket" di atas latar tipografi raksasa. Kaca di sini punya tugas: memisahkan specimen dari latar dan membuat informasi tetap terbaca di kedua tema.

## Dial

| Dial | Nilai | Alasan |
|---|---|---|
| ENERGY | 2 | Judul display besar dan satu panel fokus cukup untuk terasa hadir; sisanya tenang agar formulir dan status mudah dipindai. |
| RHYTHM | 2 | Ritme section konsisten, dengan dua jeda sengaja: hero dua kolom dan bagian cek tiket dua kolom. Daftar kategori memakai baris bergaris, bukan grid kartu. |
| MOTION | 1 | Hanya umpan balik hover, fokus, buka/tutup menu dan accordion. Tidak ada scroll reveal; informasi tidak boleh menunggu animasi. |

## Palet

Monochrome (ink, paper, abu-abu) + satu aksen fungsional `signal` (amber) untuk penanda prioritas dan status aktif. Aksen tidak dipakai untuk dekorasi.

| Token primitif | Nilai | Peran |
|---|---|---|
| `--ink-950` | `#09090B` | Latar tema gelap |
| `--ink-900` | `#101013` | Permukaan kartu gelap |
| `--ink-850` | `#16161A` | Permukaan sekunder gelap |
| `--ink-800` | `#1D1D22` | Permukaan muted gelap |
| `--ink-700` | `#26262C` | Garis gelap |
| `--paper-50` | `#FAF9F5` | Permukaan terang |
| `--paper-100` | `#F4F2EC` | Latar tema terang |
| `--paper-200` | `#ECE9E1` | Permukaan muted terang |
| `--paper-300` | `#D9D5CB` | Garis terang |
| `--grey-400` | `#A6A6AE` | Teks muted gelap |
| `--grey-600` | `#5F5F67` | Teks muted terang |
| `--signal-500` | `#FFB224` | Aksen fungsional (isi) |

Token semantik ada di `app/globals.css` (`--background`, `--foreground`, `--card`, `--primary`, `--signal`, dan seterusnya). Komponen wajib memakai token semantik lewat utilitas Tailwind, bukan hex langsung.

Kontras terukur (dihitung oleh `scripts/check-contrast.mjs`):

- Gelap: teks utama pada latar 17.46:1; teks muted pada latar 8.23:1; teks muted pada kartu 7.86:1; tombol primer 17.26:1; teks di atas signal 10.13:1.
- Terang: teks utama pada latar 17.23:1; teks muted pada latar 5.65:1; teks muted pada kartu 6.06:1; tombol primer 18.21:1; teks di atas signal 10.13:1.

## Tipografi

- **Display:** Bricolage Grotesque (400, 700). Dipilih karena bentuknya lebar dan sedikit tidak rata seperti huruf signage, sehingga judul punya karakter tanpa harus memakai font default industri.
- **Body dan UI:** Instrument Sans (400, 700). Humanis, terbuka, dan enak dibaca untuk paragraf, label formulir, dan tabel. Tidak memakai Inter/Geist sebagai default.
- Kode tiket dan kode aset memakai Instrument Sans dengan `tabular-nums` dan tracking ringan, bukan font monospace terpisah.
- Skala: display hero `clamp(2.5rem, 7vw, 4.75rem)` dengan line-height 0.95-1.0; judul section `clamp(1.75rem, 3.2vw, 2.75rem)`; body 1rem/1.6; panjang baris maksimal sekitar 65 karakter.
- Tidak ada eyebrow huruf kapital ber-tracking lebar, tidak ada aksen satu kata di judul.

## Tata Letak

- Lebar konten maksimal `72rem` (1152px); padding samping 16px mobile, 24px tablet, 32px desktop.
- Header sticky setinggi 64px, latar solid dengan garis bawah. Bukan kaca.
- Mobile: tombol "Menu" berlabel membuka sheet navigasi dari kanan; target sentuh minimal 44px.
- Hero: satu kolom di mobile, dua kolom mulai `lg`. Kolom kiri berisi pesan dan CTA, kolom kanan panel specimen kaca di atas teks raksasa "PC 14" yang samar.
- Section kategori: daftar baris dengan garis rambut (direktori layanan), bukan kartu.
- Alur lapor: empat langkah berurutan dengan garis penghubung vertikal di mobile dan horizontal di desktop. Nomor dipakai karena ini urutan nyata.
- Cek tiket: dua kolom di desktop, bertumpuk di mobile; formulir di permukaan solid, bukan kaca.
- FAQ: accordion satu kolom dengan lebar baca terbatas.

## Permukaan, Radius, Gerak

- Kartu memakai garis 1px dan permukaan solid. Bayangan tidak dipakai untuk mengangkat kartu; kedalaman hanya dari perbedaan permukaan dan garis.
- `glass-panel` hanya untuk panel contoh tiket di hero (satu elemen per halaman). Tidak boleh dipakai di navbar, sheet, kartu, dan modal sekaligus.
- Radius: `--radius` 10px; tombol dan input 8px, kartu 10px, tag kecil 6px. Tidak ada bentuk pil untuk tombol, kartu, atau input.
- Gerak: transisi 150-200ms untuk hover/fokus dan buka/tutup. `prefers-reduced-motion: reduce` mematikan smooth scroll dan durasi animasi.

## Ikon

Hanya Lucide React, dipakai bila membantu arti: `Menu` (tombol menu berlabel), `Sun`/`Moon` (toggle tema), `QrCode`, `PenLine`, `Route`, `ClipboardCheck` untuk empat langkah alur lapor, `ChevronDown` bawaan accordion, `Check`/`CircleAlert` untuk umpan balik. Tidak ada ikon sparkle, bintang, kilat, atau ikon dekoratif lain.

## Copy

- Bahasa Indonesia, kalimat aktif, kata kerja biasa, sentence case.
- Tidak memakai em dash. Tidak memakai kata "seamless", "powerful", "solusi terbaik", atau klaim tanpa bukti.
- CTA menyebut akibatnya: "Buat laporan", "Cek status tiket", "Coba lagi".
- Contoh tiket diberi label "Contoh tiket" dan bukan data nyata. Tidak ada statistik atau testimoni karangan.
- Halaman yang belum dibangun memakai label jujur "Segera hadir" dan menjelaskan isinya nanti.

## Yang Sengaja Dihindari

- Grid latar, orb radial, glow di banyak elemen, dan gradien warna.
- Kartu fitur identik berjajar dan "How it works" bergaya ikon bulat.
- Tema gelap tanpa toggle. Tema terang disediakan dan diverifikasi.
- Semua elemen berbentuk pil, bayangan lembut di setiap komponen, dan glassmorphism di seluruh halaman.
