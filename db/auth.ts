import { eq, sql } from "drizzle-orm";
import {
  isBcryptHash,
  isScryptHash,
  verifyDummyPassword,
  verifyScryptPassword,
} from "@/lib/auth";
import type { UserRole } from "@/types/domain";
import type { AnyDb } from "./reports";
import { divisions, users } from "./schema";

export interface StaffUser {
  id: string;
  fullName: string;
  email: string;
  role: Extract<UserRole, "TEKNISI" | "ADMIN">;
  divisionId: string | null;
  divisionName: string | null;
}

async function findStaffByEmail(db: AnyDb, email: string) {
  const rows = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      passwordHash: users.passwordHash,
      role: users.role,
      divisionId: users.divisionId,
      divisionName: divisions.name,
      isActive: users.isActive,
    })
    .from(users)
    .leftJoin(divisions, eq(users.divisionId, divisions.id))
    .where(eq(users.email, email.trim().toLowerCase()))
    .limit(1);
  return rows[0] ?? null;
}

/**
 * Memverifikasi login petugas. Mengembalikan null untuk semua kegagalan
 * (email tidak ada, password salah, akun nonaktif, role PELAPOR) agar
 * pemanggil menampilkan satu pesan generik yang tidak membocorkan
 * keberadaan akun.
 *
 * Hash scrypt diverifikasi di Node; hash bcrypt lama (seed demo,
 * pgcrypto) diverifikasi di database lewat crypt() agar tidak perlu
 * dependensi bcrypt.
 */
export async function verifyStaffLogin(
  db: AnyDb,
  email: string,
  password: string,
): Promise<StaffUser | null> {
  const user = await findStaffByEmail(db, email);
  if (
    !user ||
    !user.isActive ||
    (user.role !== "TEKNISI" && user.role !== "ADMIN")
  ) {
    // Samakan biaya kerja dengan verifikasi akun sah (anti-enumerasi
    // timing); hasil dummy selalu dibuang.
    verifyDummyPassword(password);
    return null;
  }

  let ok = false;
  if (isScryptHash(user.passwordHash)) {
    ok = verifyScryptPassword(password, user.passwordHash);
  } else if (!isBcryptHash(user.passwordHash)) {
    verifyDummyPassword(password);
  } else if (isBcryptHash(user.passwordHash)) {
    const result = (await db.execute(
      sql`SELECT password_hash = crypt(${password}, password_hash) AS ok
          FROM users WHERE id = ${user.id}`,
    )) as { rows: { ok?: boolean }[] };
    const row = result.rows[0];
    ok = row?.ok === true;
  }
  if (!ok) return null;

  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    divisionId: user.divisionId,
    divisionName: user.divisionName,
  };
}

/** Memuat petugas dari session; null bila akun hilang/nonaktif/bukan petugas. */
export async function getStaffById(
  db: AnyDb,
  userId: string,
): Promise<StaffUser | null> {
  const rows = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      role: users.role,
      divisionId: users.divisionId,
      divisionName: divisions.name,
      isActive: users.isActive,
    })
    .from(users)
    .leftJoin(divisions, eq(users.divisionId, divisions.id))
    .where(eq(users.id, userId))
    .limit(1);
  const user = rows[0];
  if (!user || !user.isActive) return null;
  if (user.role !== "TEKNISI" && user.role !== "ADMIN") return null;
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    divisionId: user.divisionId,
    divisionName: user.divisionName,
  };
}
