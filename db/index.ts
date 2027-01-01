import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type Database = NodePgDatabase<typeof schema>;

interface DbCache {
  url: string;
  pool: Pool;
  db: Database;
}

const globalForDb = globalThis as unknown as { umbCareDb?: DbCache };

/**
 * Membuat koneksi Drizzle ke PostgreSQL saat pertama kali dipanggil.
 * Tidak membaca env atau membuka koneksi saat modul di-import, sehingga
 * build tetap sukses tanpa DATABASE_URL.
 */
export function getDb(): Database {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL belum diset. Salin .env.example menjadi .env.local lalu isi connection string PostgreSQL.",
    );
  }

  if (globalForDb.umbCareDb?.url === url) {
    return globalForDb.umbCareDb.db;
  }

  const pool = new Pool({ connectionString: url });
  const db = drizzle(pool, { schema });
  globalForDb.umbCareDb = { url, pool, db };
  return db;
}

export { schema };
