import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { eq } from "drizzle-orm";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import {
  createSessionToken,
  hashPassword,
  readAuthSecret,
  verifyScryptPassword,
  verifySessionToken,
} from "@/lib/auth";
import { isHoneypotFilled, SlidingWindowRateLimiter } from "@/lib/rate-limit";
import { evaluateTriage } from "@/lib/triage";
import { createReport, findActiveDuplicate } from "@/db/reports";
import * as schema from "@/db/schema";
import { StaffActionError, updateStaffTicket } from "@/db/staff";
import type { StaffUser } from "@/db/auth";

describe("triage rule-based", () => {
  it("menandai laporan tes/coba-coba sebagai INDIKASI_TES", () => {
    const result = evaluateTriage({
      title: "tes tes",
      description: "ini cuma coba-coba saja, abaikan",
    });
    assert.equal(result.status, "INDIKASI_TES");
    assert.match(result.reason, /percobaan/i);
  });

  it("menandai teks repetitif sebagai INDIKASI_TES", () => {
    const result = evaluateTriage({
      title: "rusak rusak rusak",
      description: "rusak rusak rusak rusak rusak rusak rusak",
    });
    assert.equal(result.status, "INDIKASI_TES");
  });

  it("kata darurat memberi saran prioritas tinggi tanpa menolak", () => {
    const result = evaluateTriage({
      title: "Kabel lab korslet dan keluar asap",
      description:
        "Sejak jam sembilan kabel di bawah meja PC 14 korslet, ada asap dan bau gosong, ruangan kami kosongkan.",
    });
    assert.equal(result.status, "VALID");
    assert.equal(result.suggestedPriority, "TINGGI");
    assert.ok(result.emergencyKeywords.includes("korslet"));
  });

  it("deskripsi sangat pendek menjadi PERLU_CEK", () => {
    const result = evaluateTriage({
      title: "PC mati",
      description: "tidak menyala",
    });
    assert.equal(result.status, "PERLU_CEK");
  });

  it("laporan normal menjadi VALID", () => {
    const result = evaluateTriage({
      title: "PC 14 tidak menyala sama sekali",
      description:
        "PC tidak menyala sejak pagi, lampu power mati total, sudah dicoba ganti kabel power.",
      hasPhoto: true,
    });
    assert.equal(result.status, "VALID");
    assert.equal(result.suggestedPriority, null);
  });
});

describe("rate limit dan honeypot", () => {
  it("mengizinkan 3 laporan lalu menolak sampai jendela lewat", () => {
    const limiter = new SlidingWindowRateLimiter(3, 15 * 60 * 1000);
    const start = 1_000_000;
    for (let i = 0; i < 3; i += 1) {
      assert.equal(limiter.check("ip:kontak", start + i).allowed, true);
      limiter.record("ip:kontak", start + i);
    }
    const blocked = limiter.check("ip:kontak", start + 10);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSeconds > 0);
    assert.equal(
      limiter.check("ip:kontak", start + 15 * 60 * 1000 + 1).allowed,
      true,
    );
    assert.equal(limiter.check("ip:lain", start).allowed, true);
  });

  it("honeypot terisi hanya oleh bot", () => {
    assert.equal(isHoneypotFilled(""), false);
    assert.equal(isHoneypotFilled("   "), false);
    assert.equal(isHoneypotFilled(undefined), false);
    assert.equal(isHoneypotFilled("https://spam.example"), true);
  });
});

describe("auth petugas", () => {
  it("hash scrypt terverifikasi dan menolak password salah", () => {
    const stored = hashPassword("password-petugas-kuat");
    assert.ok(stored.startsWith("scrypt$"));
    assert.equal(verifyScryptPassword("password-petugas-kuat", stored), true);
    assert.equal(verifyScryptPassword("password-lain", stored), false);
    assert.equal(verifyScryptPassword("x", "bukan-hash"), false);
  });

  it("token session bertanda tangan dan kedaluwarsa", () => {
    const secret = "s".repeat(40);
    const token = createSessionToken(
      { userId: "user-1", role: "ADMIN" },
      secret,
      new Date("2027-01-02T00:00:00Z"),
    );
    const payload = verifySessionToken(
      token,
      secret,
      new Date("2027-01-02T01:00:00Z"),
    );
    assert.equal(payload?.userId, "user-1");
    assert.equal(payload?.role, "ADMIN");
    assert.equal(
      verifySessionToken(token, "x".repeat(40), new Date("2027-01-02T01:00:00Z")),
      null,
    );
    assert.equal(
      verifySessionToken(token, secret, new Date("2027-01-03T01:00:00Z")),
      null,
    );
  });

  it("secret pendek dianggap belum dikonfigurasi", () => {
    assert.equal(readAuthSecret({}), null);
    assert.equal(readAuthSecret({ AUTH_SECRET: "pendek" }), null);
    assert.equal(readAuthSecret({ AUTH_SECRET: "s".repeat(32) }), "s".repeat(32));
  });
});

const root = process.cwd();
const readSql = (relativePath: string) =>
  readFile(path.join(root, relativePath), "utf8");

let client: PGlite;
let db: PgliteDatabase<typeof schema>;

before(async () => {
  client = await PGlite.create({ extensions: { pgcrypto } });
  await client.exec(await readSql("db/migrations/0001_init.sql"));
  await client.exec(await readSql("db/migrations/0002_triage.sql"));
  // Migrasi 0002 + 0003 idempoten: menjalankan ulang tidak error.
  await client.exec(await readSql("db/migrations/0002_triage.sql"));
  await client.exec(await readSql("db/migrations/0003_affected_count.sql"));
  await client.exec(await readSql("db/migrations/0003_affected_count.sql"));
  await client.exec(await readSql("db/seed.sql"));
  await client.exec(await readSql("db/seed-demo.sql"));
  db = drizzle(client, { schema });
});

after(async () => {
  await client.close();
});

async function seedIds() {
  const [room] = await db
    .select()
    .from(schema.rooms)
    .where(eq(schema.rooms.code, "LAB-208"));
  const [asset] = await db
    .select()
    .from(schema.assets)
    .where(eq(schema.assets.assetCode, "LAB208-PC-14"));
  const [category] = await db
    .select()
    .from(schema.categories)
    .where(eq(schema.categories.name, "Hardware PC / Monitor"));
  assert.ok(room && asset && category);
  return { room, asset, category };
}

describe("duplikat dan triage saat tiket dibuat", () => {
  it("mendeteksi tiket aktif pada aset yang sama", async () => {
    const { room, asset, category } = await seedIds();
    const created = await createReport(
      db,
      {
        reporterName: "Mahasiswa Uji",
        reporterContact: "uji@umb.ac.id",
        buildingId: room.buildingId,
        roomId: room.id,
        assetId: asset.id,
        categoryId: category.id,
        title: "PC 14 layar berkedip terus",
        description:
          "Layar PC 14 berkedip sejak praktikum pagi, kabel HDMI sudah dicoba dipasang ulang.",
      },
      null,
    );
    const duplicate = await findActiveDuplicate(db, room.id, asset.id);
    assert.equal(duplicate?.ticketCode, created.ticketCode);

    const [ticket] = await db
      .select()
      .from(schema.tickets)
      .where(eq(schema.tickets.ticketCode, created.ticketCode));
    assert.equal(ticket?.triageStatus, "VALID");
    assert.ok(ticket?.triageCheckedAt);
  });

  it("tidak menandai tiket selesai sebagai duplikat aktif", async () => {
    const { room } = await seedIds();
    const duplicate = await findActiveDuplicate(db, room.id, null);
    // Tiket contoh ruangan tanpa aset berstatus selesai/ditolak tidak aktif,
    // dan tiket aset spesifik tidak dihitung sebagai duplikat ruangan umum.
    assert.equal(duplicate, null);
  });
});

describe("otorisasi workspace teknisi", () => {
  it("teknisi divisi lain ditolak mengubah tiket", async () => {
    const [ticket] = await db.select().from(schema.tickets).limit(1);
    assert.ok(ticket);
    const outsider: StaffUser = {
      id: "00000000-0000-4000-8000-000000000001",
      fullName: "Teknisi Lain",
      email: "lain@umb.ac.id",
      role: "TEKNISI",
      divisionId: "00000000-0000-4000-8000-000000000002",
      divisionName: "Divisi Lain",
    };
    await assert.rejects(
      () => updateStaffTicket(db, outsider, ticket.id, { status: "DIPROSES" }),
      (error: unknown) =>
        error instanceof StaffActionError && error.status === 403,
    );
  });

  it("transisi status tidak sah ditolak", async () => {
    const [admin] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, "admin@umbcare.local"));
    const [waiting] = await db
      .select()
      .from(schema.tickets)
      .where(eq(schema.tickets.status, "MENUNGGU"))
      .limit(1);
    assert.ok(admin && waiting);
    const actor: StaffUser = {
      id: admin.id,
      fullName: admin.fullName,
      email: admin.email,
      role: "ADMIN",
      divisionId: null,
      divisionName: null,
    };
    // MENUNGGU langsung SELESAI tanpa catatan penyelesaian ditolak.
    await assert.rejects(
      () => updateStaffTicket(db, actor, waiting.id, { status: "SELESAI" }),
      StaffActionError,
    );
  });
});
