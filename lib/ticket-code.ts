export const TICKET_CODE_PREFIX = "UMBC";

const TICKET_CODE_PATTERN = /^UMBC-(\d{4})-(\d{1,4})$/;

export interface ParsedTicketCode {
  code: string;
  year: number;
  sequence: number;
}

export function formatTicketCode(year: number, sequence: number): string {
  if (!Number.isInteger(year) || year < 1000 || year > 9999) {
    throw new RangeError("Tahun kode tiket harus empat digit.");
  }
  if (!Number.isInteger(sequence) || sequence < 1 || sequence > 9999) {
    throw new RangeError("Nomor urut kode tiket harus 1 sampai 9999.");
  }
  return `${TICKET_CODE_PREFIX}-${year}-${String(sequence).padStart(4, "0")}`;
}

export function parseTicketCode(raw: string): ParsedTicketCode | null {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, "");
  const match = TICKET_CODE_PATTERN.exec(cleaned);
  if (!match) return null;

  const year = Number(match[1]);
  const sequence = Number(match[2]);
  if (sequence < 1 || sequence > 9999) return null;

  return { code: formatTicketCode(year, sequence), year, sequence };
}

/**
 * Mengembalikan kode tiket baku (huruf besar, spasi dibuang, nomor urut
 * dipad ke empat digit) bila bisa diurai; jika tidak, string bersih apa adanya.
 */
export function normalizeTicketCode(raw: string): string {
  const parsed = parseTicketCode(raw);
  if (parsed) return parsed.code;
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export function isValidTicketCode(raw: string): boolean {
  return parseTicketCode(raw) !== null;
}

/** Tahun kode tiket mengikuti zona waktu kampus, bukan zona server. */
export function currentTicketYear(now: Date = new Date()): number {
  const year = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
  }).format(now);
  return Number(year);
}

/**
 * Kode berikutnya setelah nomor urut terbesar yang sudah ada pada tahun itu.
 * latestSequence null berarti belum ada tiket pada tahun tersebut.
 * Melempar RangeError bila kuota 9999 tiket per tahun habis.
 */
export function nextTicketCode(
  year: number,
  latestSequence: number | null,
): string {
  if (latestSequence !== null && (!Number.isInteger(latestSequence) || latestSequence < 0)) {
    throw new RangeError("Nomor urut terakhir tidak valid.");
  }
  return formatTicketCode(year, (latestSequence ?? 0) + 1);
}

interface PgErrorLike {
  code?: unknown;
  constraint?: unknown;
  message?: unknown;
  cause?: unknown;
}

/**
 * Benar hanya untuk pelanggaran unique constraint ticket_code (SQLSTATE
 * 23505). Error Drizzle membungkus error driver di properti cause, jadi
 * rantai cause ikut diperiksa. Pelanggaran unique lain tidak ditelan agar
 * tidak di-retry membabi buta.
 */
export function isTicketCodeUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current !== null && typeof current === "object"; depth += 1) {
    const candidate = current as PgErrorLike;
    const constraint = typeof candidate.constraint === "string" ? candidate.constraint : "";
    const message = typeof candidate.message === "string" ? candidate.message : "";
    if (
      candidate.code === "23505" &&
      (constraint.includes("ticket_code") || message.includes("ticket_code"))
    ) {
      return true;
    }
    current = candidate.cause;
  }
  return false;
}

/**
 * Menjalankan attempt dan mengulang hanya bila insert kalah balapan kode
 * tiket (unique violation ticket_code). Setiap pengulangan wajib menghitung
 * ulang nomor urut dari database, bukan memakai kandidat yang sama.
 */
export async function withTicketCodeRetry<T>(
  attempt: (attemptNumber: number) => Promise<T>,
  maxAttempts = 5,
): Promise<T> {
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw new RangeError("maxAttempts harus bilangan bulat minimal 1.");
  }
  let lastError: unknown;
  for (let attemptNumber = 1; attemptNumber <= maxAttempts; attemptNumber += 1) {
    try {
      return await attempt(attemptNumber);
    } catch (error) {
      lastError = error;
      if (!isTicketCodeUniqueViolation(error) || attemptNumber === maxAttempts) {
        throw error;
      }
    }
  }
  throw lastError;
}
