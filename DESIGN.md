# UMB-Care Design Direction — Branch `design/umb-emerald`

Dokumen ini adalah sumber kebenaran desain UMB-Care (lahir di branch `design/umb-emerald`, kini arah desain utama). Nilai teknisnya hidup di `app/globals.css` dan `lib/fonts.ts`; dokumen ini menjelaskan aturan dan alasannya.

## Referensi Visual

Referensi utama branch ini adalah **Gambar 1**: layout agensi digital gelap (*dark precision tech / agency layout*) dengan ciri:

- Kanvas gelap dalam, hampir hitam, dengan *ambient radial glow* berwarna lembut di belakang bagian atas hero yang memudar halus ke latar.
- Tipografi monumental yang tajam: judul besar rapat, kontras teks putih tegas melawan abu-abu redup pada kata pelengkap (*two-tone headline*).
- Kartu kaca tipis membulat tegas (radius 16px) dengan border rambut 1px (gaya kartu `>95%` di kanan Gambar 1).
- Micro-label dalam kurung siku `[ ... ]` dan eyebrow huruf kapital kecil ber-tracking, memakai font mono.
- Grid garis tipis sebagai struktur section, label kurung siku di sisi kiri seperti `[ WHO WE ARE ]`.
- Tombol membulat 12px: satu tombol putih solid, sisanya outline tipis dengan ikon panah `→`.

Adaptasi untuk UMB-Care (Universitas Mayasari Bakti): glow biru pada Gambar 1 diganti **hijau emerald UMB**, konten dan struktur mengikuti kebutuhan helpdesk fasilitas kampus. **Tanpa elemen 3D melayang** (keycap, kubus, ikon kaca dekoratif) dan **tanpa kolase foto** — keduanya sengaja tidak dibawa dari referensi. Foto yang dipakai adalah aset resmi UMB-Care: latar hero, satu thumbnail *dark moody* per kartu kategori, dan ilustrasi empty state; bukan kolase.

## Tema: Dark-Only

Branch ini **dark-only**. Toggle tema terang dari `main` dihapus; tidak ada token terang yang dipertahankan setengah jalan. Satu-satunya pengecualian adalah halaman cetak `/qr` yang tetap berlatar putih bersih `#FFFFFF` dengan tinta hitam agar QR Code tajam dipindai. Bila branch ini nanti diadopsi dan tema terang dibutuhkan lagi, tema terang harus dirancang ulang sebagai pekerjaan tersendiri, bukan dihidupkan dari token lama.

## Sistem Warna — Prinsip 90/8/2

Identitas Universitas Mayasari Bakti diterapkan dengan prinsip **90/8/2**: sekitar 90% permukaan adalah base gelap netral, sekitar 8% aksen kampus emerald, dan maksimal 2% aksen pendukung kuning emas/oranye yang hanya muncul sebagai penanda status.

**Blok kuning solid `#FFB224` dihapus total** — tidak ada lagi tombol utama, logo box, atau badge besar berwarna kuning/amber solid. Token `signal` lama tidak dipakai di branch ini.

### Base (~90%)

| Token | Nilai | Peran |
|---|---|---|
| `--background` | `#09090B` | Kanvas utama |
| `--background-deep` | `#0A0A0C` | Permukaan panel/kartu |
| `--glass-background` | `rgba(255,255,255,0.035)` | Permukaan kaca tipis, `backdrop-blur-md` |
| `--glass-border` / `--border` | `rgba(255,255,255,0.10)` | Border rambut 1px |
| `--foreground` | `#FAFAFA` | Teks utama putih tegas |
| `--muted-foreground` | `#A1A1AA` (zinc-400) | Teks isi/deskripsi |
| `--heading-dim` | `#A1A1AA` (zinc-400, `--foreground-secondary`) | Kata pelengkap *two-tone headline* saja |

Kata pelengkap two-tone memakai `#A1A1AA` agar tetap redup dibanding frasa inti `#FAFAFA` tetapi lolos WCAG AA (UX audit); `#52525B` tidak dipakai untuk teks penting apa pun karena rasionya hanya ~2,68:1 di atas `#09090B`.

### Aksen Kampus (~8%): Emerald UMB

| Token | Nilai | Peran |
|---|---|---|
| `--umb-emerald` | `#10B981` | Dot aktif, indikator, aksen logo, ring fokus |
| `--umb-emerald-strong` | `#059669` | Varian dalam untuk gradien glow |
| `--umb-glow` | `rgba(16,185,129,0.28)` | *Ambient radial glow* di belakang atas hero, memudar ke `#09090B` |

Glow hanya satu sumber cahaya ambient di hero (boleh diulang sangat tipis di section penutup), tidak menempel di setiap kartu, dan tidak boleh menenggelamkan teks: teks di atas glow tetap harus terbaca tanpa usaha.

### Tombol

- **Tombol utama** (`Buat laporan`, submit form, CTA primer lain): monokrom putih `#FAFAFA` dengan teks `#09090B`, radius 12px (`rounded-xl`), tinggi CTA hero 48px.
- **Tombol sekunder** (`Cek status tiket`, CTA kecil): outline tipis ala Gambar 1 — `border border-white/20 bg-white/[0.03] text-white` — dengan ikon panah `→` bila ruangnya cukup.
- Tidak ada tombol berwarna emerald solid dan tidak ada tombol kuning solid.

### Aksen Pendukung (≤2%): Status Saja

Kuning emas `#FACC15` dan oranye `#F97316` **khusus** untuk dot 6px + *soft pill badge* status/prioritas tiket. Bentuknya selalu pill lembut: latar warna status transparan sekitar 12–14%, teks tint terang dari warna yang sama, dot solid 6px. Tidak pernah blok solid besar.

| Status / prioritas | Warna dot | Bentuk |
|---|---|---|
| `DIPROSES`, prioritas `TINGGI` | Oranye `#F97316` | Soft pill oranye |
| `MENUNGGU_SPAREPART`, prioritas `SEDANG` | Kuning emas `#FACC15` | Soft pill kuning |
| `SELESAI`, `AKTIF` | Emerald `#10B981` | Soft pill emerald |
| `MENUNGGU`, prioritas `RENDAH` | Zinc `#A1A1AA` | Soft pill netral |
| `DITOLAK`, prioritas `KRITIS` | Merah `#FF7A70` | Soft pill merah |

Bintang penilaian umpan balik boleh memakai kuning emas sebagai isian kecil; itu termasuk kuota ≤2% yang sama.

Kontras pasangan token yang dipakai teks diperiksa oleh `scripts/check-contrast.mjs` (`npm run check:contrast`) dan harus lulus tanpa menurunkan ambang.

## Sistem Tipografi — Geist + Geist Mono

Dua font via `next/font/google`, dipasang di root layout dan dipetakan di `app/globals.css`:

- `Geist` → variabel `--font-geist-sans` → utilitas `font-sans` (seluruh UI).
- `Geist Mono` → variabel `--font-geist-mono` → utilitas `font-mono` (label dan kode).

Tidak ada font display terpisah di branch ini; hierarki dibangun dari ukuran, bobot, dan tracking Geist.

| Peran | Aturan |
|---|---|
| Navbar & breadcrumb | Geist 14px `font-medium`. Logo horizontal resmi `/logo-horizontal.png` (mark `U` putih + centang emerald + teks UMB-Care) setinggi 28px, bukan kotak kuning solid dan bukan monogram teks. Menu aktif ditandai titik emerald kecil. |
| Eyebrow & label kurung siku | Geist Mono 11px, uppercase, `tracking-[0.08em]`. Contoh: `UNIVERSITAS MAYASARI BAKTI`, `[ CONTOH TIKET ]`, `[ KATEGORI ]`, `[ ALUR LAPOR ]`, `[ FAQ ]`. |
| Hero headline (`/`) | Geist 36–56px responsif (`text-4xl md:text-6xl`), `font-semibold` (hindari ExtraBold kaku), `tracking-[-0.035em]`, `leading-[0.98–1.05]`. |
| Section heading (two-tone) | Geist 24–32px, `font-semibold`, `tracking-[-0.025em]`. Frasa inti `#FAFAFA`, kata pelengkap `#A1A1AA`. |
| Body, deskripsi, form, FAQ | Geist 14–15px, `font-normal`/`font-medium`, `text-zinc-400`, `leading-relaxed`. Label form 14px `font-medium` warna foreground. |
| Kode tiket, aset, KPI, timestamp | Geist Mono dengan `tabular-nums`: `UMBC-2027-0012`, `LAB208-PC-14`, `LAB-208`, timestamp timeline, counter angka. Utilitas `ticket-code` memetakan ke Geist Mono. |

## Tata Letak & Komponen

- Lebar konten maksimal `72rem` (1152px); padding samping 16px mobile, 24px tablet, 32px desktop. Target sentuh minimal 44px di semua kontrol.
- **Navbar sticky**: transparan di atas foto hero (`bg-transparent backdrop-blur-md border-b border-white/[0.06]`), berubah lembut saat scroll menjadi `bg-[#09090B]/80`. Logo `/logo-horizontal.png` `h-7 w-auto object-contain`, nav Geist 14px, indikator titik emerald kecil pada menu aktif, tombol Menu `rounded-xl` berlabel "Menu" yang tetap aksesibel. Di route tanpa hero navbar tetap terbaca karena latar halaman gelap dan keadaan scroll-nya.
- **Hero (`/`)**: foto `/hero-bg.jpg` sebagai layer absolut mulai `top: 0` di belakang navbar (`h-[560px] object-cover object-top opacity-85`), dengan overlay gradient bawah `from-transparent via-[#09090B]/40 to-[#09090B]` dan scrim kiri agar teks tetap lolos WCAG AA; glow CSS emerald hanya penguat sangat tipis di atas foto, bukan sumber cahaya kedua. Eyebrow Geist Mono `UNIVERSITAS MAYASARI BAKTI` dengan dot emerald 6px. Judul Geist besar **full putih `#FAFAFA`** dan singkat: "Fasilitas rusak, lapor di sini." Gaya *two-tone* ("kami catat sampai selesai") hidup di section kedua di bawah hero, bukan di judul hero. Hero tidak mengulang daftar kategori (itu tugas section `/#kategori` di bawahnya) agar scroll mobile singkat: judul langsung diikuti deskripsi dan CTA. Deskripsi maksimal dua kalimat pendek agar CTA tidak terdorong ke bawah, lalu CTA `rounded-xl h-12` berjarak `gap-2.5`: `Buat laporan` putih solid + `Cek status tiket` outline berpanah `→`, berdampingan di `sm:` ke atas.
- **Kartu contoh tiket** (`UMBC-2027-0012`): adaptasi kartu `>95%` Gambar 1 — glass panel tipis `bg-white/[0.035] backdrop-blur-md border-white/[0.10]`, `rounded-2xl` padding 20px, pemisah `border-white/[0.08]`, badge `Diproses` soft pill oranye ber-dot 6px `rounded-full`, kode tiket dan `LAB208-PC-14` dalam Geist Mono `tabular-nums`, tetap berlabel `[ CONTOH TIKET ]` — tanpa badge prioritas dan tanpa caption tambahan, cukup kode, pill status, dan metadata singkat.
- **Section di bawah hero**: *two-tone headline*, struktur grid garis tipis `border-white/[0.08]`, label kurung siku Geist Mono di sisi kiri (`[ KATEGORI ]`, `[ ALUR LAPOR ]`, `[ FAQ ]`) seperti `[ WHO WE ARE ]` di Gambar 1. Teks isi tetap `text-zinc-400`.
- **Kartu kategori** (`/#kategori`): empat kartu `rounded-2xl overflow-hidden` kaca tipis, masing-masing dengan thumbnail foto *dark moody* `aspect-video` di bagian atas (`/categories/it-lab.jpg`, `jaringan.jpg`, `sarpras.jpg`, `kebersihan.jpg`), gradient scrim gelap dari bawah, judul divisi di atas scrim, dan zoom halus `group-hover:scale-105 duration-500`. Di bawah foto hanya satu kalimat deskripsi singkat dan aksi kecil `Laporkan →` (target sentuh ≥44px) ke `/lapor`; tanpa daftar sub-kategori dan tanpa pill prioritas di landing — detail itu hidup di form `/lapor`. Grid 2×2 di `md:` ke atas, satu kolom di mobile. Alt text bermakna; teks di bawah foto tetap terbaca AA.
- **Halaman petugas** (`/login`, `/teknisi`): token yang sama — kanvas `#09090B`, kartu kaca `rounded-2xl`, tombol/input `rounded-xl`, badge `rounded-full`, Geist + Geist Mono `tabular-nums` untuk kode/counter/KPI. Tab hash memakai pill `rounded-xl` dengan counter mono. Badge triage mengikuti pola soft pill status: `VALID` emerald, `PERLU_CEK` kuning emas, `INDIKASI_TES` merah lembut, selalu disertai alasan teks agar warna bukan satu-satunya penanda.
- **Dashboard admin = Operational Command Center** (`/admin`, satu dashboard & satu sumber data yang sama, hanya tampilannya khusus operasional): aura console padat ala Linear/Vercel Admin, berbeda dari landing marketing — tanpa hero besar/glow dekoratif, kanvas `#09090B` matte, garis `1px` `white/[0.08]`, emerald hanya indikator aktif + KPI positif. Desktop: sidebar ringkas 216px (ikon Lucide + label + counter mono, indikator aktif garis emerald); mobile: tab bar sticky `grid-cols-5` (ikon di atas label singkat 11px: Ringkasan, Tiket, Ruangan, Aset, QR — kelimanya selalu terlihat di 390px, tidak digeser tersembunyi). Tanpa navbar/footer publik: header console satu baris kompak (judul + `Nama · Admin` + tombol ghost `Keluar`, deskripsi hanya di desktop) dan footer minimal satu baris. Kartu tiket: header kode Geist Mono + badge status/prioritas/triage/terdampak sebaris wrap terkendali, body judul/deskripsi → thumbnail foto bukti inline pendek `h-40 object-contain` di atas `bg-zinc-950/60` (varian compact khusus kartu admin) → grid metadata 2 kolom kompak, footer panel aksi terpisah rata tepi `bg-white/[0.025] border-t white/[0.08] rounded-b-2xl` dengan dropdown keputusan/assign/eskalasi sejajar `md:grid-cols-3`. Filter tiket `grid-cols-2` di mobile (`lg:grid-cols-4`) dengan select `min-h-11 text-sm` (target sentuh 44px), baris kontrol satu baris (jumlah tiket + toggle). Daftar tiket punya toggle `Kartu` vs `Tabel Ringkas` (data & filter sama, pilihan disimpan lokal); tabel ringkas scroll-x terkendali dan barisnya membuka kartu detail yang sama. KPI grid 2×2 mobile / 4×1 desktop, angka Geist Mono `tabular-nums text-2xl`; kartu bar `md:grid-cols-2`, fill `bg-emerald-500/80` di atas track `h-1.5 bg-white/[0.06]`, nama panjang `truncate` + count `shrink-0`, tanpa library grafik. Badge tiket seragam `text-[11px] px-2.5 py-1 rounded-full`.
- **Foto bukti in-app**: thumbnail inline `rounded-xl aspect-[16/10] object-cover` border `white/10` + label kecil (kartu admin memakai varian compact `h-40 object-contain`), klik membuka lightbox modal di halaman yang sama (X/Esc/backdrop, caption kode tiket). Src selalu route proxy internal `/api/tickets/[kode]/photo?type=report|resolution` — browser tidak pernah melihat domain Supabase Storage, dan URL storage tidak dikirim ke klien (hanya boolean keberadaan foto).
- **Route lain** (`/lapor`, `/cek-tiket/[kode]`, `/qr`): mewarisi token warna, Geist + Geist Mono, glass panel tipis, dan radius dari `app/globals.css`. Badge status selalu soft pill ber-dot `rounded-full`. Keadaan kosong (mis. tiket tidak ditemukan) menampilkan `/empty-state.jpg` 160px `rounded-2xl mix-blend-lighten` di atas pesannya agar menyatu dengan kanvas. `/qr` tetap QR vektor dinamis berlatar putih bersih `#FFFFFF` untuk cetak — tidak pernah diganti gambar statis.
- **Form laporan ruangan-first** (`/lapor`): elemen pertama adalah kartu konteks ruangan kaca `rounded-2xl` ber-border emerald tipis. Denah resmi 1 gedung 2 lantai (Gedung Utama): tab Lantai 1/Lantai 2 + grid kartu ruangan (target sentuh ≥44px), gedung mengikuti ruangan terpilih tanpa dropdown. Di lab komputer, tombol utama "Scan QR PC" membuka pemindai kamera in-app (`html5-qrcode`, kamera belakang) dengan fallback grid nomor PC manual 01–20; hasil scan lab sebelah menawarkan pindah konteks, bukan diam-diam mengganti ruangan. Banner soft-warn tiket aktif di lokasi yang sama muncul di bawah kartu konteks dengan pill status, jumlah "N terdampak", tombol utama "Saya juga mengalami ini (+1)", dan tombol sekunder masalah berbeda. Angka terdampak memakai mono `tabular-nums` dan disorot soft emerald mulai 3 orang, tanpa memakai warna status tiket; tampil juga di cek tiket dan workspace teknisi/admin.
- **Radius konsisten** (modern membulat namun tegas ala Linear/Vercel): tombol dan input `rounded-xl` (12px), kartu kaca `rounded-2xl` (16px), tombol Menu dan wrapper logo `rounded-xl`, badge status `rounded-full`. Dilarang `rounded-none`/`rounded-sm` pada komponen interaktif maupun kartu. Bayangan hampir tidak dipakai; kedalaman dari foto/glow hero, perbedaan permukaan kaca, dan garis rambut.
- Gerak hanya umpan balik hover/fokus dan buka/tutup menu/accordion (150–200ms). Tidak ada scroll reveal. `prefers-reduced-motion: reduce` mematikan smooth scroll dan durasi animasi.

## Aset Gambar Resmi

- `app/icon.png` (512×512): mark `U` putih + centang emerald di atas rounded-square gelap `#09090B`, favicon/app icon.
- `public/logo-horizontal.png`: logo horizontal transparan untuk navbar gelap.
- `public/hero-bg.jpg`: latar hero di belakang navbar; `public/og-banner.jpg` tepat 1200×630 untuk OpenGraph/Twitter `summary_large_image` (`metadataBase` dari `NEXT_PUBLIC_APP_URL` bila terisi).
- `public/categories/*.jpg`: thumbnail empat kartu kategori. `public/empty-state.jpg`: ilustrasi keadaan kosong. `public/mockup-readme.jpg`: mockup di bagian atas README.
- Semua gambar dirender dengan `next/image` (ukuran/`sizes` tepat, `priority` hanya untuk logo dan hero). Kontras teks di atas gambar dijaga scrim dan harus tetap WCAG AA.

## Aturan Anti-Slop

- Dilarang watermark teks raksasa (mis. `"PC 14"`) di belakang kartu contoh tiket.
- Dilarang keycap/kubus 3D dekoratif, elemen 3D melayang, dan kolase foto.
- Dilarang blok warna solid besar selain tombol putih: tidak ada panel kuning, oranye, atau emerald solid.
- Dilarang glow di banyak elemen sekaligus dan gradien pelangi; satu glow emerald ambient adalah batasnya.
- Dilarang statistik/testimoni karangan; contoh tiket selalu berlabel contoh.
- Ikon hanya Lucide React bila membantu arti. Panah `→` pada CTA sekunder memakai ikon `ArrowRight` Lucide, bukan karakter teks.

## Copy

- Bahasa Indonesia, kalimat aktif, kata kerja biasa, sentence case (label mono uppercase adalah pengecualian tipografis).
- CTA menyebut akibatnya: "Buat laporan", "Cek status tiket", "Coba lagi".
- Halaman yang belum dibangun memakai label jujur "Segera hadir" dan menjelaskan isinya nanti.
