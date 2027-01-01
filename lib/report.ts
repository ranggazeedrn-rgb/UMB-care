/**
 * Validasi dan parsing murni untuk form laporan (/lapor).
 * Dipakai bersama oleh form klien dan route handler server agar aturan
 * yang dilihat pelapor sama persis dengan aturan yang ditegakkan server.
 */

export interface ReportPrefill {
  /** Nilai mentah parameter room yang sudah dibersihkan, atau null. */
  room: string | null;
  /** Nilai mentah parameter asset yang sudah dibersihkan, atau null. */
  asset: string | null;
  /** Slug divisi dari kartu landing (?divisi=it-lab), atau null. */
  division: DivisionSlug | null;
}

/**
 * Slug divisi stabil untuk tautan "Laporkan" kartu landing:
 * /lapor?divisi=it-lab | jaringan | sarpras | kebersihan.
 * Nama divisi harus sama persis dengan master data divisions di seed.
 */
export const DIVISION_SLUGS = {
  "it-lab": "IT & Lab Komputer",
  jaringan: "Jaringan & Wi-Fi",
  sarpras: "Sarana & Prasarana",
  kebersihan: "Kebersihan & Sanitasi",
} as const;
export type DivisionSlug = keyof typeof DIVISION_SLUGS;

export function divisionSlugForName(name: string): DivisionSlug | null {
  const entry = Object.entries(DIVISION_SLUGS).find(([, n]) => n === name);
  return entry ? (entry[0] as DivisionSlug) : null;
}

export function parseDivisionSlug(
  raw: string | string[] | undefined,
): DivisionSlug | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string") return null;
  const slug = value.trim().toLowerCase();
  return slug in DIVISION_SLUGS ? (slug as DivisionSlug) : null;
}

/**
 * Memilih kategori awal dari slug divisi: kategori pertama divisi itu
 * (urutan master data) terpilih dan daftar kategori terfilter ke divisi
 * tersebut; pelapor tetap bisa mengganti atau menampilkan semua.
 * Slug tidak dikenal / divisi tanpa kategori menghasilkan null (diabaikan).
 */
export function resolveDivisionPrefill(
  categories: readonly { id: string; divisionName: string }[],
  slug: DivisionSlug | null,
): { divisionName: string; categoryId: string } | null {
  if (!slug) return null;
  const divisionName = DIVISION_SLUGS[slug];
  const first = categories.find((c) => c.divisionName === divisionName);
  return first ? { divisionName, categoryId: first.id } : null;
}

const PREFILL_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{0,99}$/;

/**
 * Membersihkan satu nilai query parameter QR. Nilai sampah (path traversal,
 * spasi, karakter aneh, terlalu panjang) ditolak menjadi null agar form
 * jatuh ke pilihan manual, bukan error.
 */
export function sanitizePrefillValue(raw: string | string[] | undefined): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string") return null;
  const cleaned = value.trim().toUpperCase();
  if (!PREFILL_PATTERN.test(cleaned)) return null;
  return cleaned;
}

export function parseReportPrefill(params: {
  room?: string | string[];
  asset?: string | string[];
  divisi?: string | string[];
}): ReportPrefill {
  return {
    room: sanitizePrefillValue(params.room),
    asset: sanitizePrefillValue(params.asset),
    division: parseDivisionSlug(params.divisi),
  };
}

export interface ReportInput {
  reporterName: string;
  reporterContact: string;
  buildingId: string;
  roomId: string;
  assetId: string | null;
  categoryId: string;
  title: string;
  description: string;
}

export type ReportField = keyof ReportInput | "photo" | "form";
export type ReportErrors = Partial<Record<ReportField, string>>;

export const REPORT_LIMITS = {
  reporterName: 150,
  reporterContact: 100,
  title: 180,
  description: 2000,
} as const;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

/**
 * Memvalidasi field teks form laporan. Divisi sengaja tidak ada di sini:
 * divisi selalu diturunkan server dari kategori (auto-routing), tidak
 * pernah dipercaya dari kiriman klien.
 */
export function validateReportInput(input: ReportInput): ReportErrors {
  const errors: ReportErrors = {};

  const name = input.reporterName.trim();
  if (name.length < 3) {
    errors.reporterName = "Isi nama lengkap pelapor, minimal 3 karakter.";
  } else if (name.length > REPORT_LIMITS.reporterName) {
    errors.reporterName = `Nama maksimal ${REPORT_LIMITS.reporterName} karakter.`;
  }

  const contact = input.reporterContact.trim();
  if (contact.length < 5) {
    errors.reporterContact =
      "Isi kontak yang bisa dihubungi, misalnya email kampus atau nomor WhatsApp.";
  } else if (contact.length > REPORT_LIMITS.reporterContact) {
    errors.reporterContact = `Kontak maksimal ${REPORT_LIMITS.reporterContact} karakter.`;
  }

  if (!isUuid(input.buildingId)) {
    errors.buildingId = "Pilih gedung lokasi kerusakan.";
  }
  if (!isUuid(input.roomId)) {
    errors.roomId = "Pilih ruangan lokasi kerusakan.";
  }
  if (input.assetId !== null && !isUuid(input.assetId)) {
    errors.assetId = "Aset yang dipilih tidak valid. Pilih ulang atau kosongkan.";
  }
  if (!isUuid(input.categoryId)) {
    errors.categoryId = "Pilih kategori masalah agar laporan diarahkan ke divisi yang tepat.";
  }

  const title = input.title.trim();
  if (title.length < 8) {
    errors.title = "Tulis judul laporan yang jelas, minimal 8 karakter.";
  } else if (title.length > REPORT_LIMITS.title) {
    errors.title = `Judul maksimal ${REPORT_LIMITS.title} karakter.`;
  }

  const description = input.description.trim();
  const meaningfulWords = description
    .split(/[^A-Za-z0-9]+/)
    .filter((word) => word.length >= 3);
  if (description.length < 20 || meaningfulWords.length < 3) {
    errors.description =
      "Jelaskan kerusakannya lebih rinci, minimal 20 karakter dan 3 kata bermakna. Sebutkan gejala dan sejak kapan terjadi.";
  } else if (description.length > REPORT_LIMITS.description) {
    errors.description = `Deskripsi maksimal ${REPORT_LIMITS.description} karakter.`;
  }

  return errors;
}

export function hasReportErrors(errors: ReportErrors): boolean {
  return Object.keys(errors).length > 0;
}

/** Membersihkan input sebelum disimpan: trim dan rapatkan spasi judul. */
export function normalizeReportInput(input: ReportInput): ReportInput {
  return {
    reporterName: input.reporterName.trim(),
    reporterContact: input.reporterContact.trim(),
    buildingId: input.buildingId,
    roomId: input.roomId,
    assetId: input.assetId,
    categoryId: input.categoryId,
    title: input.title.trim().replace(/\s+/g, " "),
    description: input.description.trim(),
  };
}
