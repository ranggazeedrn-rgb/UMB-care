import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { getStaffById, type StaffUser } from "@/db/auth";
import {
  readAuthSecret,
  SESSION_COOKIE,
  verifySessionToken,
} from "@/lib/auth";

/**
 * Guard server untuk halaman petugas. Session diverifikasi dari cookie
 * bertanda tangan, lalu akun dimuat ulang dari database agar akun yang
 * dinonaktifkan/dihapus langsung kehilangan akses.
 */

export type StaffAccess =
  | { state: "ok"; user: StaffUser }
  | { state: "unavailable"; reason: string }
  | { state: "unauthenticated" }
  | { state: "forbidden"; user: StaffUser };

export function staffUnavailableReason(): string | null {
  if (!process.env.DATABASE_URL) {
    return "Database UMB-Care belum terhubung di server ini, jadi halaman petugas belum bisa dibuka.";
  }
  if (!readAuthSecret()) {
    return "Login petugas belum dikonfigurasi di server ini (AUTH_SECRET belum diset), jadi halaman petugas belum bisa dibuka.";
  }
  return null;
}

export async function getCurrentStaff(): Promise<StaffUser | null> {
  const secret = readAuthSecret();
  if (!secret || !process.env.DATABASE_URL) return null;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const payload = verifySessionToken(token, secret);
  if (!payload) return null;
  try {
    return await getStaffById(getDb(), payload.userId);
  } catch {
    return null;
  }
}

/**
 * Memeriksa akses halaman petugas tanpa melempar redirect, agar halaman
 * bisa menampilkan state unavailable yang jujur saat env belum lengkap.
 */
export async function checkStaffAccess(
  allowedRoles: readonly StaffUser["role"][],
): Promise<StaffAccess> {
  const unavailable = staffUnavailableReason();
  if (unavailable) return { state: "unavailable", reason: unavailable };
  const user = await getCurrentStaff();
  if (!user) return { state: "unauthenticated" };
  if (!allowedRoles.includes(user.role)) {
    return { state: "forbidden", user };
  }
  return { state: "ok", user };
}

/** Untuk route handler API: petugas saat ini atau null (401 di pemanggil). */
export async function requireApiStaff(
  allowedRoles: readonly StaffUser["role"][],
): Promise<StaffUser | null> {
  const access = await checkStaffAccess(allowedRoles);
  return access.state === "ok" ? access.user : null;
}

export function redirectToLogin(nextPath: string): never {
  redirect(`/login?next=${encodeURIComponent(nextPath)}`);
}
