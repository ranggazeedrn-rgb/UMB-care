import { existsSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { hashPassword } from "../lib/auth";

/**
 * Membuat/memperbarui akun petugas pertama (ADMIN/TEKNISI) tanpa
 * password default di repo. Password dibaca dari env STAFF_PASSWORD
 * agar tidak tertulis di riwayat shell:
 *
 *   STAFF_PASSWORD='...' npm run db:create-staff -- \
 *     --email admin@umb.ac.id --name "Nama Admin" --role ADMIN
 *   STAFF_PASSWORD='...' npm run db:create-staff -- \
 *     --email teknisi@umb.ac.id --name "Nama Teknisi" --role TEKNISI \
 *     --division "IT & Lab Komputer"
 *
 * Hash memakai scrypt (lib/auth.ts). Menjalankan ulang dengan email
 * yang sama memperbarui nama/role/divisi/password akun tersebut.
 */

const root = process.cwd();

function loadEnv(): void {
  for (const name of [".env.local", ".env"]) {
    const file = path.join(root, name);
    if (existsSync(file)) {
      process.loadEnvFile(file);
      return;
    }
  }
}

function arg(name: string): string | null {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? (process.argv[index + 1] ?? null) : null;
}

async function main(): Promise<void> {
  loadEnv();
  const connectionString = process.env.DATABASE_URL;
  const password = process.env.STAFF_PASSWORD;
  const email = arg("email")?.trim().toLowerCase();
  const name = arg("name")?.trim();
  const role = arg("role")?.trim().toUpperCase();
  const divisionName = arg("division")?.trim() || null;

  if (!connectionString) {
    console.error("DATABASE_URL belum diset di .env.local.");
    process.exit(1);
  }
  if (!password || password.length < 10) {
    console.error(
      "Set env STAFF_PASSWORD dengan password minimal 10 karakter (jangan tulis di argumen).",
    );
    process.exit(1);
  }
  if (!email || !name || (role !== "ADMIN" && role !== "TEKNISI")) {
    console.error(
      'Wajib: --email, --name, --role ADMIN|TEKNISI. Teknisi sebaiknya juga --division "Nama Divisi".',
    );
    process.exit(1);
  }

  const client = new Client({ connectionString });
  await client.connect();
  try {
    let divisionId: string | null = null;
    if (divisionName) {
      const found = await client.query<{ id: string }>(
        "SELECT id FROM divisions WHERE name = $1",
        [divisionName],
      );
      if (!found.rows[0]) {
        console.error(`Divisi "${divisionName}" tidak ditemukan di master data.`);
        process.exit(1);
      }
      divisionId = found.rows[0].id;
    }
    await client.query(
      `INSERT INTO users (full_name, email, password_hash, role, division_id, is_active)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       ON CONFLICT (email) DO UPDATE SET
         full_name = EXCLUDED.full_name,
         password_hash = EXCLUDED.password_hash,
         role = EXCLUDED.role,
         division_id = EXCLUDED.division_id,
         is_active = TRUE`,
      [name, email, hashPassword(password), role, divisionId],
    );
    console.log(`Akun ${role} ${email} siap dipakai login di /login.`);
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(
    "Gagal membuat akun petugas:",
    error instanceof Error ? error.message : error,
  );
  process.exit(1);
});
