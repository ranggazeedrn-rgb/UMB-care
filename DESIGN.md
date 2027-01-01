# UMB-Care Design Direction — Branch `design/umb-emerald`

Dokumen ini adalah sumber kebenaran desain untuk branch `design/umb-emerald`. Nilai teknisnya hidup di `app/globals.css` dan `lib/fonts.ts`; dokumen ini menjelaskan aturan dan alasannya. Branch ini adalah alternatif desain untuk dibandingkan dengan `main` lewat deploy preview Vercel, bukan pengganti yang sudah diputuskan.

## Referensi Visual

Referensi utama branch ini adalah **Gambar 1**: layout agensi digital gelap (*dark precision tech / agency layout*) dengan ciri:

- Kanvas gelap dalam, hampir hitam, dengan *ambient radial glow* berwarna lembut di belakang bagian atas hero yang memudar halus ke latar.
- Tipografi monumental yang tajam: judul besar rapat, kontras teks putih tegas melawan abu-abu redup pada kata pelengkap (*two-tone headline*).
- Kartu kaca tipis bersudut tegas dengan border rambut 1px (gaya kartu `>95%` di kanan Gambar 1).
- Micro-label dalam kurung siku `[ ... ]` dan eyebrow huruf kapital kecil ber-tracking, memakai font mono.
- Grid garis tipis sebagai struktur section, label kurung siku di sisi kiri seperti `[ WHO WE ARE ]`.
- Tombol tajam: satu tombol putih solid, sisanya outline tipis dengan ikon panah `→`.

Adaptasi untuk UMB-Care (Universitas Mayasari Bakti): glow biru pada Gambar 1 diganti **hijau emerald UMB**, konten dan struktur mengikuti kebutuhan helpdesk fasilitas kampus. **Tanpa elemen 3D melayang** (keycap, kubus, ikon kaca dekoratif) dan **tanpa kolase foto** — keduanya sengaja tidak dibawa dari referensi.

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
| `--heading-dim` | `#52525B` (zinc-600) | Kata pelengkap *two-tone headline* saja |

`#52525B` hanya boleh dipakai untuk kata pelengkap pada judul section besar (24px ke atas), di mana frasa inti berwarna `#FAFAFA` membawa makna utamanya. Warna ini tidak boleh dipakai untuk teks isi, label, atau informasi yang harus dibaca.

### Aksen Kampus (~8%): Emerald UMB

| Token | Nilai | Peran |
|---|---|---|
| `--umb-emerald` | `#10B981` | Dot aktif, indikator, aksen logo, ring fokus |
| `--umb-emerald-strong` | `#059669` | Varian dalam untuk gradien glow |
| `--umb-glow` | `rgba(16,185,129,0.28)` | *Ambient radial glow* di belakang atas hero, memudar ke `#09090B` |

Glow hanya satu sumber cahaya ambient di hero (boleh diulang sangat tipis di section penutup), tidak menempel di setiap kartu, dan tidak boleh menenggelamkan teks: teks di atas glow tetap harus terbaca tanpa usaha.

### Tombol

- **Tombol utama** (`Buat laporan`, submit form, CTA primer lain): monokrom putih `#FAFAFA` dengan teks `#09090B`, sudut tajam.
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
| Navbar & breadcrumb | Geist 14px `font-medium`. Logo `U` monokrom dengan border/aksen emerald tipis, bukan kotak kuning solid. Menu aktif ditandai titik emerald kecil. |
| Eyebrow & label kurung siku | Geist Mono 11px, uppercase, `tracking-[0.08em]`. Contoh: `UNIVERSITAS MAYASARI BAKTI`, `[ IT & LAB ]`, `[ JARINGAN ]`, `[ SARPRAS ]`, `[ KEBERSIHAN ]`, `[ KATEGORI ]`, `[ ALUR LAPOR ]`, `[ FAQ ]`. |
| Hero headline (`/`) | Geist 36–56px responsif (`text-4xl md:text-6xl`), `font-semibold` (hindari ExtraBold kaku), `tracking-[-0.035em]`, `leading-[0.98–1.05]`. |
| Section heading (two-tone) | Geist 24–32px, `font-semibold`, `tracking-[-0.025em]`. Frasa inti `#FAFAFA`, kata pelengkap `#52525B`. |
| Body, deskripsi, form, FAQ | Geist 14–15px, `font-normal`/`font-medium`, `text-zinc-400`, `leading-relaxed`. Label form 14px `font-medium` warna foreground. |
| Kode tiket, aset, KPI, timestamp | Geist Mono dengan `tabular-nums`: `UMBC-2027-0012`, `LAB1-PC-14`, `LAB-KOM-1`, timestamp timeline, counter angka. Utilitas `ticket-code` memetakan ke Geist Mono. |

## Tata Letak & Komponen

- Lebar konten maksimal `72rem` (1152px); padding samping 16px mobile, 24px tablet, 32px desktop. Target sentuh minimal 44px di semua kontrol.
- **Navbar sticky**: kaca gelap tipis `bg-[#09090B]/70 backdrop-blur-md border-b border-white/[0.08]`, logo `U` monokrom beraksen emerald tipis, nav Geist 14px, indikator titik emerald kecil pada menu aktif, menu mobile berlabel "Menu" yang tetap aksesibel.
- **Hero (`/`)**: *ambient radial glow* emerald di atas layar meniru posisi dan kelembutan glow biru Gambar 1. Eyebrow Geist Mono `UNIVERSITAS MAYASARI BAKTI` dengan dot emerald 6px. Judul Geist besar. Di bawah judul, satu baris bracket tags Geist Mono `[ IT & LAB ] [ JARINGAN ] [ SARPRAS ] [ KEBERSIHAN ]` (wrap rapi di HP) yang mengarah ke `/#kategori`. Deskripsi singkat, lalu CTA `Buat laporan` putih solid + `Cek status tiket` outline berpanah `→`.
- **Kartu contoh tiket** (`UMBC-2027-0012`): adaptasi kartu `>95%` Gambar 1 — glass panel tipis, sudut rapi, border halus 1px, badge `Diproses` soft pill oranye ber-dot 6px, kode tiket dan `LAB1-PC-14` dalam Geist Mono `tabular-nums`, tetap berlabel contoh dan bukan data nyata.
- **Section di bawah hero**: *two-tone headline*, struktur grid garis tipis `border-white/[0.08]`, label kurung siku Geist Mono di sisi kiri (`[ KATEGORI ]`, `[ ALUR LAPOR ]`, `[ FAQ ]`) seperti `[ WHO WE ARE ]` di Gambar 1. Teks isi tetap `text-zinc-400`.
- **Route lain** (`/lapor`, `/cek-tiket/[kode]`, `/qr`): mewarisi token warna, Geist + Geist Mono, glass panel tipis, dan tombol tajam dari `app/globals.css`. Badge status selalu soft pill ber-dot. `/qr` tetap latar putih bersih `#FFFFFF` untuk cetak.
- Radius tajam: kartu dan panel maksimal 8px, tombol dan input sekitar 4–6px, pill hanya untuk badge status. Bayangan hampir tidak dipakai; kedalaman dari glow hero, perbedaan permukaan kaca, dan garis rambut.
- Gerak hanya umpan balik hover/fokus dan buka/tutup menu/accordion (150–200ms). Tidak ada scroll reveal. `prefers-reduced-motion: reduce` mematikan smooth scroll dan durasi animasi.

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
