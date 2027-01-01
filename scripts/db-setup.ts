import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { Client } from "pg";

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

async function runSqlFile(client: Client, relativePath: string): Promise<void> {
  const file = path.join(root, relativePath);
  const sql = await readFile(file, "utf8");
  await client.query(sql);
  console.log(`Selesai: ${relativePath}`);
}

async function main(): Promise<void> {
  loadEnv();

  const args = new Set(process.argv.slice(2));
  const withDemo = args.has("--demo");
  const seedOnly = args.has("--seed-only");

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error(
      "DATABASE_URL belum diset. Salin .env.example menjadi .env.local lalu isi connection string PostgreSQL.",
    );
    process.exit(1);
  }

  const client = new Client({ connectionString });
  await client.connect();

  try {
    if (!seedOnly) {
      await runSqlFile(client, "db/migrations/0001_init.sql");
      await runSqlFile(client, "db/migrations/0002_triage.sql");
      await runSqlFile(client, "db/migrations/0003_affected_count.sql");
    }
    await runSqlFile(client, "db/seed.sql");
    if (withDemo) {
      await runSqlFile(client, "db/seed-demo.sql");
    }
    console.log(withDemo ? "Database siap dengan data demo." : "Database siap dengan data awal.");
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error("Gagal menyiapkan database:", error instanceof Error ? error.message : error);
  process.exit(1);
});
