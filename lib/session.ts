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

type CurrentStaffResult =
  | { state: "ok"; user: StaffUser }
  | { state: "unauthenticated" }
  | { state: "unavailable" };

/**
 * Memuat petugas dari cookie sesi, membedakan cookie tidak
 * valid/kedaluwarsa (`unauthenticated`) dari gangguan database saat
 * memuat akun (`unavailable`) — yang terakhir tidak boleh ditelan
 * menjadi redirect login diam-diam (temuan audit L2).
 */
async function getCurrentStaffResult(): Promise<CurrentStaffResult> {
  const secret = readAuthSecret();
  if (!secret || !process.env.DATABASE_URL) return { state: "unauthenticated" };
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const payload = verifySessionToken(token, secret);
  if (!payload) return { state: "unauthenticated" };
  try {
    const user = await getStaffById(getDb(), payload.userId);
    return user ? { state: "ok", user } : { state: "unauthenticated" };
  } catch (error) {
    console.error("[db] memuat akun petugas dari sesi gagal:", error);
    return { state: "unavailable" };
  }
}

export async function getCurrentStaff(): Promise<StaffUser | null> {
  const result = await getCurrentStaffResult();
  return result.state === "ok" ? result.user : null;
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
  const current = await getCurrentStaffResult();
  if (current.state === "unavailable") {
    return {
      state: "unavailable",
      reason:
        "Layanan database sementara tidak tersedia, silakan coba lagi sebentar lagi. Sesi loginmu tidak hilang.",
    };
  }
  if (current.state === "unauthenticated") return { state: "unauthenticated" };
  const user = current.user;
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
