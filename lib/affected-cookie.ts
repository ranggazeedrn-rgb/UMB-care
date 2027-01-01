import { parseTicketCode } from "@/lib/ticket-code";

/**
 * Cookie anonim penanda "+1 terdampak" yang sudah dipakai perangkat ini.
 * Isinya JSON array kode tiket (di-encode agar aman sebagai nilai cookie),
 * httpOnly di sisi route handler. Murni (tanpa next/headers) agar bisa
 * diuji unit; route handler yang memasang atribut cookie-nya.
 */

export const AFFECTED_COOKIE_NAME = "umb_affected";
/** 180 hari dalam detik. */
export const AFFECTED_COOKIE_MAX_AGE = 180 * 24 * 60 * 60;
/** Batas jumlah kode yang disimpan; yang tertua dibuang lebih dulu. */
export const AFFECTED_COOKIE_MAX_CODES = 100;

function normalizeCodes(codes: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of codes) {
    const parsed = parseTicketCode(raw);
    if (!parsed || seen.has(parsed.code)) continue;
    seen.add(parsed.code);
    result.push(parsed.code);
  }
  return result.slice(-AFFECTED_COOKIE_MAX_CODES);
}

/** Mengurai nilai cookie; nilai rusak/sampah menjadi array kosong. */
export function parseAffectedCookie(value: string | null | undefined): string[] {
  if (!value) return [];
  let text = value.trim();
  if (!text) return [];
  try {
    text = decodeURIComponent(text);
  } catch {
    // Bukan hasil encodeURIComponent; coba urai apa adanya di bawah.
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (!Array.isArray(parsed)) return [];
    return normalizeCodes(
      parsed.filter((item): item is string => typeof item === "string"),
    );
  } catch {
    return [];
  }
}

export function serializeAffectedCookie(codes: readonly string[]): string {
  return encodeURIComponent(JSON.stringify(normalizeCodes(codes)));
}

export function hasAffected(codes: readonly string[], ticketCode: string): boolean {
  const parsed = parseTicketCode(ticketCode);
  if (!parsed) return false;
  return normalizeCodes(codes).includes(parsed.code);
}

/** Menambah kode tiket (tanpa duplikat); kode tidak valid diabaikan. */
export function addAffected(codes: readonly string[], ticketCode: string): string[] {
  return normalizeCodes([...codes, ticketCode]);
}
