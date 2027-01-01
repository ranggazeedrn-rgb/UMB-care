import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { asc, eq } from "drizzle-orm";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "@/db/schema";
import { insertTicketWithGeneratedCode } from "@/db/tickets";

const root = process.cwd();
const readSql = (relativePath: string) => readFile(path.join(root, relativePath), "utf8");

let client: PGlite;
let db: PgliteDatabase<typeof schema>;

before(async () => {
  client = await PGlite.create({ extensions: { pgcrypto } });
  await client.exec(await readSql("db/migrations/0001_init.sql"));
  await client.exec(await readSql("db/migrations/0002_triage.sql"));
  await client.exec(await readSql("db/migrations/0003_affected_count.sql"));
  await client.exec(await readSql("db/seed.sql"));
  await client.exec(await readSql("db/seed-demo.sql"));
  db = drizzle(client, { schema });
});

after(async () => {
  await client.close();
});

describe("migrasi 0001_init.sql", () => {
  it("membuat delapan tabel domain", async () => {
    const result = await client.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' ORDER BY table_name`,
    );
    assert.deepEqual(
      result.rows.map((row) => row.table_name),
      [
        "assets",
        "buildings",
        "categories",
        "divisions",
        "rooms",
        "ticket_logs",
        "tickets",
        "users",
      ],
    );
  });

  it("menolak rating di luar 1 sampai 5", async () => {
    await assert.rejects(() =>
      client.query(
        `UPDATE tickets SET rating = 6 WHERE ticket_code = 'UMBC-2026-0001'`,
      ),
    );
  });
});

describe("seed.sql", () => {
  it("mengisi master data fasilitas dan kategori", async () => {
    const divisions = await db.select().from(schema.divisions).orderBy(asc(schema.divisions.name));
    assert.equal(divisions.length, 4);

    const categories = await db.select().from(schema.categories);
    assert.equal(categories.length, 13);

    const buildings = await db.select().from(schema.buildings);
    assert.equal(buildings.length, 1);
    assert.equal(buildings[0]?.code, "GEDUNG-UTAMA");
    assert.equal(buildings[0]?.floors, 2);

    const rooms = await db.select().from(schema.rooms);
    assert.equal(rooms.length, 10);
    assert.equal(rooms.filter((room) => room.isActive).length, 10);
    assert.equal(rooms.filter((room) => room.floor === 2).length, 5);
    assert.equal(rooms.filter((room) => room.floor === 1).length, 5);

    const assets = await db.select().from(schema.assets);
    assert.equal(assets.length, 40);
    assert.equal(assets.filter((asset) => asset.isActive).length, 40);
  });

  it("membuat 20 PC per lab dengan kode dan slug QR sesuai PRD", async () => {
    const pcs = await db
      .select()
      .from(schema.assets)
      .where(eq(schema.assets.assetType, "PC"));
    assert.equal(pcs.length, 40);

    const pc14 = pcs.find((asset) => asset.assetCode === "LAB208-PC-14");
    assert.ok(pc14, "aset LAB208-PC-14 harus ada");
    assert.equal(pc14.qrCodeSlug, "LAB208-PC-14");

    const lab2First = pcs.find((asset) => asset.assetCode === "LAB209-PC-01");
    assert.equal(lab2First?.qrCodeSlug, "LAB209-PC-01");

    const labRooms = await db
      .select()
      .from(schema.rooms)
      .where(eq(schema.rooms.roomType, "LAB_KOMPUTER"));
    assert.equal(labRooms.length, 2);
  });

  it("membuat akun demo dengan password ter-hash bcrypt", async () => {
    const users = await db.select().from(schema.users);
    assert.equal(users.length, 6);
    assert.equal(users.filter((user) => user.role === "TEKNISI").length, 4);

    const admin = users.find((user) => user.email === "admin@umbcare.local");
    assert.ok(admin, "akun admin harus ada");

    const check = await client.query<{ ok: boolean }>(
      `SELECT password_hash = crypt($1, password_hash) AS ok FROM users WHERE email = $2`,
      ["UMBCare2027!", "admin@umbcare.local"],
    );
    assert.equal(check.rows[0]?.ok, true);

    const wrong = await client.query<{ ok: boolean }>(
      `SELECT password_hash = crypt($1, password_hash) AS ok FROM users WHERE email = $2`,
      ["salah-password", "admin@umbcare.local"],
    );
    assert.equal(wrong.rows[0]?.ok, false);
  });

  it("aman dijalankan ulang tanpa menggandakan data", async () => {
    await client.exec(await readSql("db/seed.sql"));
    await client.exec(await readSql("db/seed-demo.sql"));

    const divisions = await db.select().from(schema.divisions);
    const tickets = await db.select().from(schema.tickets);
    const logs = await db.select().from(schema.ticketLogs);
    assert.equal(divisions.length, 4);
    assert.equal(tickets.length, 7);
    assert.equal(logs.length, 18);
  });
});

describe("seed-demo.sql lewat Drizzle", () => {
  it("mengisi tiket contoh dengan relasi kategori, ruangan, dan aset", async () => {
    const tickets = await db.select().from(schema.tickets);
    assert.equal(tickets.length, 7);

    const pcTicket = await db.query.tickets.findFirst({
      where: eq(schema.tickets.ticketCode, "UMBC-2026-0001"),
      with: { category: true, room: true, asset: true, logs: true },
    });
    assert.ok(pcTicket);
    assert.equal(pcTicket.status, "SELESAI");
    assert.equal(pcTicket.priority, "TINGGI");
    assert.equal(pcTicket.category.name, "Hardware PC / Monitor");
    assert.equal(pcTicket.room.code, "LAB-208");
    assert.equal(pcTicket.asset?.assetCode, "LAB208-PC-14");
    assert.equal(pcTicket.logs.length, 3);
  });

  it("mengurutkan log tiap tiket dan mencakup lima status", async () => {
    const statuses = new Set((await db.select().from(schema.tickets)).map((t) => t.status));
    assert.deepEqual(statuses, new Set(["MENUNGGU", "DIPROSES", "MENUNGGU_SPAREPART", "SELESAI", "DITOLAK"]));

    const logs = await db.query.ticketLogs.findMany({
      with: { ticket: true },
      orderBy: (log, { asc: ascLog }) => [ascLog(log.ticketId), ascLog(log.createdAt)],
    });
    for (const log of logs) {
      assert.ok(log.ticket.ticketCode.startsWith("UMBC-"));
    }
  });
});

describe("fondasi Phase 1: migrasi ulang dan alokasi kode tiket", () => {
  it("migrasi aman dijalankan ulang tanpa mengubah data", async () => {
    await client.exec(await readSql("db/migrations/0001_init.sql"));
    await client.exec(await readSql("db/migrations/0002_triage.sql"));
    await client.exec(await readSql("db/migrations/0003_affected_count.sql"));
    const divisions = await db.select().from(schema.divisions);
    assert.equal(divisions.length, 4);
  });

  it("mengalokasikan kode berikutnya dari data yang sudah ada", async () => {
    const category = (await db.select().from(schema.categories)).find(
      (row) => row.name === "Hardware PC / Monitor",
    );
    const room = (await db.select().from(schema.rooms)).find(
      (row) => row.code === "LAB-208",
    );
    assert.ok(category && room);

    // Seed demo sudah memakai UMBC-2027-0001, jadi tiket baru mulai 0002.
    const first = await insertTicketWithGeneratedCode(
      db,
      {
        reporterName: "Pelapor Uji",
        categoryId: category.id,
        divisionId: category.divisionId,
        roomId: room.id,
        title: "Uji alokasi kode",
        description: "Tiket uji alokasi kode otomatis.",
      },
      {
        year: 2027,
        initialLog: { actorName: "Pelapor Uji", note: "Tiket dibuat." },
      },
    );
    assert.equal(first.ticketCode, "UMBC-2027-0002");
    assert.equal(first.status, "MENUNGGU");

    const second = await insertTicketWithGeneratedCode(
      db,
      {
        reporterName: "Pelapor Uji",
        categoryId: category.id,
        divisionId: category.divisionId,
        roomId: room.id,
        title: "Uji alokasi kode kedua",
        description: "Tiket uji alokasi kode otomatis kedua.",
      },
      { year: 2027 },
    );
    assert.equal(second.ticketCode, "UMBC-2027-0003");

    const logs = await db
      .select()
      .from(schema.ticketLogs)
      .where(eq(schema.ticketLogs.ticketId, first.id));
    assert.equal(logs.length, 1);
    assert.equal(logs[0]?.newStatus, "MENUNGGU");
  });
});
