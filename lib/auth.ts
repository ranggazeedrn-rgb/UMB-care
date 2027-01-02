import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import type { UserRole } from "@/types/domain";

/**
 * Autentikasi petugas UMB-Care.
 *
 * Hash password akun baru memakai scrypt (Node crypto) dengan format
 * berprefix `scrypt$N$r$p$salt$hash`. Hash lama dari seed demo adalah
 * bcrypt pgcrypto (`$2a$...`/`$2b$...`); verifikasinya dilakukan di
 * database lewat `crypt()` (lihat db/auth.ts), bukan di sini, agar tidak
 * perlu dependensi bcrypt tambahan.
 *
 * Session adalah token bertanda tangan HMAC-SHA256 (payload JSON
 * base64url + tanda tangan), disimpan di cookie httpOnly. Secret dari
 * env AUTH_SECRET; tanpa secret yang cukup kuat, login dinonaktifkan
 * secara jujur — tidak ada fallback secret lemah.
 */

export const SESSION_COOKIE = "umb_care_session";
export const SESSION_MAX_AGE_SECONDS = 12 * 60 * 60; // 12 jam

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEY_LENGTH = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, SCRYPT_KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return [
    "scrypt",
    SCRYPT_N,
    SCRYPT_R,
    SCRYPT_P,
    salt.toString("base64url"),
    derived.toString("base64url"),
  ].join("$");
}

/**
 * Hash dummy konstan (bukan kredensial siapa pun) untuk menyamakan
 * biaya verifikasi login akun tidak dikenal/nonaktif dengan akun sah,
 * agar keberadaan akun tidak bocor lewat timing respons.
 */
export const DUMMY_PASSWORD_HASH =
  "scrypt$16384$8$1$MQkoAloI4wcDRs97J79tSQ$LZwgMfVwhE4E1wZI29fT7DO13ly8lbZZwAEmVnbID2NTc-EXmyUEbQiABYAZoLR1QcdjDIjJvU2W9uJ0ocgFeg";

/** Verifikasi dummy berbiaya sama; hasilnya selalu dibuang pemanggil. */
export function verifyDummyPassword(password: string): void {
  verifyScryptPassword(password, DUMMY_PASSWORD_HASH);
}

export function isScryptHash(stored: string): boolean {
  return stored.startsWith("scrypt$");
}

export function isBcryptHash(stored: string): boolean {
  return /^\$2[aby]\$/.test(stored);
}

export function verifyScryptPassword(
  password: string,
  stored: string,
): boolean {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, nRaw, rRaw, pRaw, saltRaw, hashRaw] = parts;
  const N = Number(nRaw);
  const r = Number(rRaw);
  const p = Number(pRaw);
  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) {
    return false;
  }
  // Batasi parameter dari hash tersimpan agar hash rusak/asing tidak
  // bisa memaksa komputasi raksasa.
  if (N < 1024 || N > 65536 || r < 1 || r > 16 || p < 1 || p > 4) {
    return false;
  }
  try {
    const salt = Buffer.from(saltRaw, "base64url");
    const expected = Buffer.from(hashRaw, "base64url");
    if (salt.length === 0 || expected.length === 0) return false;
    const derived = scryptSync(password, salt, expected.length, { N, r, p });
    return (
      derived.length === expected.length && timingSafeEqual(derived, expected)
    );
  } catch {
    return false;
  }
}

export interface SessionPayload {
  userId: string;
  role: UserRole;
  /** Unix epoch detik saat token kedaluwarsa. */
  exp: number;
}

/** Secret session dari env; null bila belum diset atau terlalu pendek. */
export function readAuthSecret(
  env: Record<string, string | undefined> = process.env,
): string | null {
  const secret = env.AUTH_SECRET?.trim();
  if (!secret || secret.length < 32) return null;
  return secret;
}

function sign(payloadPart: string, secret: string): string {
  return createHmac("sha256", secret).update(payloadPart).digest("base64url");
}

export function createSessionToken(
  payload: Omit<SessionPayload, "exp">,
  secret: string,
  now: Date = new Date(),
): string {
  const full: SessionPayload = {
    ...payload,
    exp: Math.floor(now.getTime() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const payloadPart = Buffer.from(JSON.stringify(full), "utf8").toString(
    "base64url",
  );
  return `${payloadPart}.${sign(payloadPart, secret)}`;
}

export function verifySessionToken(
  token: string | undefined | null,
  secret: string,
  now: Date = new Date(),
): SessionPayload | null {
  if (!token) return null;
  const [payloadPart, signature, ...rest] = token.split(".");
  if (!payloadPart || !signature || rest.length > 0) return null;

  const expected = sign(payloadPart, secret);
  const given = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(payloadPart, "base64url").toString("utf8"),
    ) as Partial<SessionPayload>;
    if (
      typeof payload.userId !== "string" ||
      (payload.role !== "TEKNISI" && payload.role !== "ADMIN") ||
      typeof payload.exp !== "number" ||
      payload.exp <= Math.floor(now.getTime() / 1000)
    ) {
      return null;
    }
    return payload as SessionPayload;
  } catch {
    return null;
  }
}

export function sessionCookieOptions(): {
  httpOnly: true;
  sameSite: "lax";
  secure: boolean;
  path: "/";
  maxAge: number;
} {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}
