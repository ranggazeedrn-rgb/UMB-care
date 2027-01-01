# Phase 1: Foundation & Setup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menyiapkan fondasi UMB-Care yang bisa dijalankan: Next.js App Router + TypeScript, design system monochrome gelap, skema PostgreSQL + Drizzle + seed, konfigurasi routing hash, dan layout dasar responsif.

**Architecture:** Route group datar di `app/` dengan komponen presentasi di `components/`, modul domain murni di `lib/` dan `config/` (tanpa dependensi React/DB), tipe domain di `types/` sebagai sumber nilai enum, dan lapisan data di `db/` (schema Drizzle + SQL migration + seed). Halaman Phase 1: landing `/` dengan empat anchor PRD, shell hash-tab untuk `/teknisi` dan `/admin`, serta placeholder berlabel untuk `/lapor` dan `/cek-tiket/[kode]` yang akan diisi pada Phase 2.

**Tech Stack:** Next.js 16 (App Router), TypeScript, Tailwind CSS v4, shadcn/ui (Base UI), Lucide React, next-themes, Drizzle ORM + `pg`, PostgreSQL (Neon/Supabase), PGlite untuk tes migrasi.

**Spec:** `PRD & Skema Database UMB-Care.md` (root repo; salinan di `/tmp/opencode/uploads/d0f49dc8-3d63-482d-8a8a-f75b9b270f1c/`)

## Global Constraints

- Semua copy UI berbahasa Indonesia; dilarang memakai karakter em dash di teks yang ditulis agen.
- Dark mode default, light mode berfungsi penuh lewat toggle; warna hanya lewat token semantik.
- Palet monochrome (ink/paper/grey) + satu aksen fungsional `signal`; glassmorphism maksimal satu permukaan (panel contoh tiket di hero).
- Mobile-first: tanpa overflow horizontal di 320px+, target sentuh minimal 44px, navbar mobile memakai menu berlabel "Menu".
- Tanpa angka statistik, testimoni, atau klaim yang tidak bersumber; contoh tiket diberi label "Contoh tiket".
- Struktur folder wajib: `app/`, `components/`, `config/`, `hooks/`, `lib/`, `types/`, `db/`, `scripts/`, `tests/`, `docs/`.
- Import alias `@/*` mengarah ke root proyek; TypeScript strict; tidak ada `any` tanpa alasan.
- Kolom dan enum database mengikuti PRD (snake_case di SQL, camelCase di Drizzle).

## Review Focus

1. Hash asing atau rusak (`#`, `#tidak-ada`, `#MENUNGGU`, `%E0%A4%A`) harus jatuh ke fallback tanpa error.
2. Muat langsung URL ber-hash (`/teknisi#selesai`, `/#faq`) harus mengaktifkan tab/section yang benar setelah hidrasi.
3. Kode tiket huruf kecil, berspasi, atau tanpa padding (`umbc-2027-12`) dinormalisasi; kode tidak valid menampilkan error inline dan tidak berpindah halaman.
4. Lebar 320-390px dengan kode tiket/kategori panjang tidak boleh overflow; target sentuh tetap 44px.
5. `DATABASE_URL` tidak diset saat build: build tetap sukses, dan `getDb()` baru melempar error jelas saat dipanggil.

---

### Task 1: Scaffold Next.js, Tailwind, shadcn/ui, dan dependensi

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `postcss.config.mjs`, `components.json`, `app/*` (scaffold), `.gitignore`
- Create: `lib/utils.ts` (dari shadcn)

**Interfaces:**
- Produces: alias `@/*` → root; script npm `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `db:setup`, `db:setup:demo`, `db:studio`.

- [ ] **Step 1:** Scaffold `create-next-app@latest` (TypeScript, Tailwind, App Router, ESLint, alias `@/*`, tanpa `src/`) di direktori sementara, salin ke root repo tanpa `node_modules`, lalu `npm install`.
- [ ] **Step 2:** Install `next-themes lucide-react drizzle-orm pg`; dev: `drizzle-kit @types/pg tsx @electric-sql/pglite`.
- [ ] **Step 3:** Jalankan `npx shadcn@latest init` (Base UI) lalu `npx shadcn@latest add button badge card input sheet accordion tabs separator alert skeleton`. Baca file hasil generate dan catat API aktual (`render` vs `asChild`, prop `Tabs`).
- [ ] **Step 4:** Tambah script `typecheck`, `test` (`node --import tsx --test tests/*.test.ts`), `db:setup`, `db:setup:demo`, `db:studio`.
- [ ] **Verify:** `npm run build` exit 0 pada scaffold default.

### Task 2: Design system, tema global, dan font

**Files:**
- Create: `DESIGN.md`, `app/globals.css`, `lib/fonts.ts`, `components/layout/theme-provider.tsx`, `components/layout/theme-toggle.tsx`
- Modify: `app/layout.tsx`, `app/globals.css` (hasil shadcn)

**Interfaces:**
- Produces: token semantik Tailwind (`bg-background`, `text-foreground`, `bg-card`, `border-border`, `text-muted-foreground`, `bg-primary`, `text-signal`, `bg-signal`, utilitas `font-display`, `glass-panel`); `ThemeProvider` (next-themes, `attribute="class"`, default `dark`); `ThemeToggle` tombol ikon 44px dengan `aria-label` dinamis.

- [ ] **Step 1:** Tulis `DESIGN.md`: Design Read, dial `ENERGY 2 / RHYTHM 2 / MOTION 1`, palet monochrome + aksen `signal`, alasan tiap keputusan, aturan glassmorphism (hanya `.glass-panel` di hero) dan radius.
- [ ] **Step 2:** Definisikan token tiga lapis di `app/globals.css` (primitif → semantik `:root` / `.dark` → `@theme inline`), base layer (cursor pointer, focus-visible outline, `scroll-padding-top`, reduced motion), utilitas `glass-panel`.
- [ ] **Step 3:** Muat `Bricolage_Grotesque` (display) dan `Instrument_Sans` (body) via `next/font/google` di `lib/fonts.ts`; pasang variabel di `<html lang="id" suppressHydrationWarning>`.
- [ ] **Verify:** `npm run typecheck`; pemeriksaan kontras token dengan `scripts/check-contrast.mjs` (rasio teks utama ≥ 4.5:1 di kedua tema).

### Task 3: Tipe domain, skema database, seed, dan tes PGlite

**Files:**
- Create: `types/domain.ts`, `types/entities.ts`, `types/index.ts`
- Create: `db/schema/enums.ts`, `db/schema/organization.ts`, `db/schema/facilities.ts`, `db/schema/ticketing.ts`, `db/schema/relations.ts`, `db/schema/index.ts`, `db/index.ts`, `db/migrations/0001_init.sql`, `db/seed.sql`, `db/seed-demo.sql`
- Create: `scripts/db-setup.ts`, `drizzle.config.ts`, `.env.example`, `tests/database.test.ts`

**Interfaces:**
- Produces: konstanta `USER_ROLES`, `TICKET_PRIORITIES`, `TICKET_STATUSES`, `ASSET_STATUSES`, `ROOM_TYPES`, `ASSET_TYPES` + tipe unionnya, label `TICKET_STATUS_LABELS`, `TICKET_PRIORITY_LABELS`; tabel Drizzle `divisions`, `users`, `buildings`, `rooms`, `assets`, `categories`, `tickets`, `ticketLogs`; tipe entitas `Division`, `User`, `Building`, `Room`, `Asset`, `Category`, `Ticket`, `TicketLog`; `getDb(): Database` lazy (lempar error jelas bila `DATABASE_URL` kosong, tanpa efek samping saat import); `Database` tipe drizzle node-postgres dengan schema.
- SQL: 8 tabel + 4 enum + trigger `set_updated_at` + index PRD dan index tambahan (`ticket_logs(ticket_id, created_at)`, `tickets(reporter_id)`, `tickets(assigned_to)`, `rooms(building_id)`, `categories(division_id)`, `users(division_id)`).
- Seed: 4 divisi, 12 kategori, 2 gedung, 10 ruangan, 40 PC lab (LAB1-PC-01..20, LAB2-PC-01..20) + aset proyektor/AC/AP, 6 akun dev (1 admin, 4 teknisi, 1 pelapor) dengan password dev `UMBCare2027!`. `seed-demo.sql` menambah 6 tiket contoh + log.

- [ ] **Step 1:** Tulis tes PGlite (`tests/database.test.ts`): buat PGlite dengan ekstensi `pgcrypto`, jalankan `0001_init.sql`, `seed.sql`, `seed-demo.sql`; lewat Drizzle `drizzle(pglite, { schema })` query `divisions`, `tickets` + relasi log; assert jumlah baris, 8 tabel ada, dan `crypt()` menghasilkan password terverifikasi.
- [ ] **Step 2:** Jalankan tes (gagal karena file belum ada).
- [ ] **Step 3:** Implementasikan tipe domain, schema Drizzle, SQL migration, seed, `getDb()`, `scripts/db-setup.ts` (memuat `.env.local` via `process.loadEnvFile`, flag `--demo`, `--seed-only`).
- [ ] **Step 4:** `npm test` hijau; `npm run typecheck` hijau.

### Task 4: Routing hash dan modul kode tiket

**Files:**
- Create: `config/navigation.ts`, `lib/hash-routing.ts`, `lib/ticket-code.ts`, `hooks/use-hash-route.ts`, `components/hash/hash-tabs.tsx`
- Create: `tests/hash-routing.test.ts`, `tests/ticket-code.test.ts`

**Interfaces:**
- `config/navigation.ts`: `HASH_SECTIONS` (landing: `kategori`, `alur-lapor`, `cek-tiket`, `faq`; ticketDetail: `detail`, `timeline`, `feedback`; technician: `menunggu`, `diproses`, `menunggu-sparepart`, `selesai` dengan `status`; admin: `ringkasan`, `tiket`, `ruangan`, `aset`, `qr-generator`), `DEFAULT_HASH`, tipe `HashScope`, `HashId<S>`, `MAIN_NAV`, `ROLE_NAV`, `ROUTES`.
- `lib/hash-routing.ts`: `normalizeHash(raw: string): string` (aman terhadap `%` rusak), `isHashId<S>(scope, value): value is HashId<S>`, `resolveHash<S>(scope, rawHash, fallback): HashId<S>`, `hashHref(pathname, hash): string`.
- `lib/ticket-code.ts`: `formatTicketCode(year, sequence): string`, `parseTicketCode(raw): { code; year; sequence } | null`, `normalizeTicketCode(raw): string`, `isValidTicketCode(raw): boolean`.
- `hooks/use-hash-route.ts`: `useHashRoute<S>(scope, fallback)` → `{ activeHash, selectHash }`; sinkron pada mount, `hashchange`, `popstate`; `selectHash` memakai `history.pushState`.
- `components/hash/hash-tabs.tsx`: `HashTabs` (membungkus Tabs shadcn, value dari hook) dan `HashTabsNav` (merender TabsList + TabsTrigger dari `HASH_SECTIONS[scope]`).

- [ ] **Step 1:** Tulis tes unit untuk hash (termasuk kasus Review Focus 1 & 2) dan kode tiket (normalisasi, padding, sequence 0 ditolak).
- [ ] **Step 2:** Implementasikan modul; `npm test` hijau.

### Task 5: Layout dasar, navbar responsif, footer, dan route Phase 1

**Files:**
- Create: `components/layout/site-header.tsx`, `components/layout/mobile-nav.tsx`, `components/layout/site-footer.tsx`, `components/shared/coming-soon.tsx`
- Modify: `app/layout.tsx`; Create: `app/not-found.tsx`, `app/lapor/page.tsx`, `app/cek-tiket/page.tsx`, `app/cek-tiket/[kode]/page.tsx`, `app/teknisi/page.tsx`, `app/admin/page.tsx`

**Interfaces:**
- `SiteHeader` (sticky, solid, wordmark "UMB-Care", nav utama dari `MAIN_NAV`, `ThemeToggle`, CTA "Buat laporan"; mobile: tombol "Menu" membuka Sheet berisi nav, `ROLE_NAV`, CTA).
- `SiteFooter` (wordmark, ringkasan, nav utama, tautan petugas).
- `ComingSoon` menerima `{ title, description, items?, backHref?, backLabel? }`.
- `/cek-tiket/[kode]`: `params: Promise<{ kode: string }>`; kode invalid → pesan "Kode tiket tidak valid" + tautan `/#cek-tiket`; valid → tampilkan kode + label Phase 2.
- `/teknisi` dan `/admin`: shell dengan `HashTabs` + `HashTabsNav` dan panel empty-state berlabel tahap berikutnya (bukan data palsu).
- `app/layout.tsx`: `lang="id"`, metadata title template, skip link "Lewati ke konten utama", `<main id="konten">`, `<SiteHeader/>`, `<SiteFooter/>`, `ThemeProvider`.

- [ ] **Verify:** `npm run typecheck`; `npm run build` (membutuhkan halaman `/` sudah ada).

### Task 6: Landing page dengan empat anchor PRD

**Files:**
- Create: `config/services.ts`; `components/landing/hero.tsx`, `ticket-specimen.tsx`, `capability-strip.tsx`, `service-categories.tsx`, `reporting-flow.tsx`, `ticket-lookup.tsx`, `faq-section.tsx`, `app/icon.svg` (placeholder wordmark); Modify: `app/page.tsx`

**Interfaces:**
- `config/services.ts`: `SERVICE_DIVISIONS` (4 divisi, deskripsi, daftar kategori + prioritas default, sama persis dengan seed SQL).
- Section ids: `kategori`, `alur-lapor`, `cek-tiket`, `faq` dengan `scroll-mt-24`.
- `TicketLookup` (client): input berlabel "Kode tiket", normalisasi via `normalizeTicketCode`, validasi `isValidTicketCode`, error inline (`aria-invalid`, `aria-describedby`), sukses → `router.push("/cek-tiket/" + code)`.
- `Hero`: H1 display, subcopy, CTA "Buat laporan" (`/lapor`) + "Cek status tiket" (`/#cek-tiket`), panel `glass-panel` "Contoh tiket" dengan latar tipografi raksasa.
- `ServiceCategories` merender `SERVICE_DIVISIONS`; `ReportingFlow` 4 langkah berurutan; `FaqSection` Accordion 5 pertanyaan spesifik PRD.

- [ ] **Verify:** `npm run typecheck` dan `npm run lint`.

### Task 7: Dokumentasi, verifikasi, dan Delivery Gate

**Files:**
- Create: `README.md`, `GLOSSARY.md`, `scripts/check-contrast.mjs`; Modify: plan (centang).

- [ ] **Step 1:** `npm run typecheck && npm run lint && npm test && npm run build` semua exit 0.
- [ ] **Step 2:** Jalankan server produksi lokal; cek HTTP 200 untuk `/`, `/lapor`, `/teknisi`, `/admin`, `/cek-tiket/UMBC-2027-0012`, `/cek-tiket/xxxx`; cek `/cek-tiket` redirect ke `/#cek-tiket`.
- [ ] **Step 3:** Jika browser tersedia: uji klik satu per satu (menu mobile buka/tutup + Escape, tautan anchor, toggle tema di kedua mode, accordion FAQ, form cek tiket valid/invalid, hash tab `/teknisi#selesai` dan `/admin#aset` saat muat langsung + back/forward), ukur overflow 320/375/768/1280px, target sentuh ≥44px, screenshot terang/gelap, nol error console. Jika browser tidak tersedia, laporkan keterbatasan dan verifikasi lewat inspeksi kode + HTTP.
- [ ] **Step 4:** Tulis laporan Delivery Gate antislop + ringkasan bukti verifikasi; jangan mengklaim lulus tanpa output segar.

## Self-Review

- **Spec coverage:** Scope Phase 1 di pesan pengguna (struktur folder, skema + seed, routing hash untuk landing/teknisi/admin/detail tiket, layout dasar) terpetakan ke Task 1-6; halaman `/lapor` dan `/cek-tiket` lengkap sengaja ditunda ke Phase 2 (hanya placeholder berlabel).
- **Type consistency:** `HashScope`, `HashId`, `ROUTES`, `MAIN_NAV`, `getDb`, `normalizeTicketCode` dipakai konsisten di Task 4-6.
- **Review Focus:** butir 1-3 diuji di Task 4, butir 4-5 diverifikasi di Task 7.
