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
