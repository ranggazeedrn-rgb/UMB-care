import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { eq } from "drizzle-orm";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "@/db/schema";
import {
  createReport,
  getPublicTicket,
  getQrMasterData,
  getReportFormData,
  ReportValidationError,
  resolvePrefill,
  submitTicketFeedback,
} from "@/db/reports";
import { parseReportPrefill, type ReportInput } from "@/lib/report";

const root = process.cwd();
const readSql = (relativePath: string) =>
  readFile(path.join(root, relativePath), "utf8");

let client: PGlite;
let db: PgliteDatabase<typeof schema>;

before(async () => {
  client = await PGlite.create({ extensions: { pgcrypto } });
  await client.exec(await readSql("db/migrations/0001_init.sql"));
  await client.exec(await readSql("db/migrations/0002_triage.sql"));
  await client.exec(await readSql("db/migrations/0003_affected_count.sql"));
  await client.exec(await readSql("db/seed.sql"));
  db = drizzle(client, { schema });
});

after(async () => {
  await client.close();
});

async function baseInput(): Promise<ReportInput> {
  const data = await getReportFormData(db);
  const prefill = resolvePrefill(data, parseReportPrefill({ asset: "LAB208-PC-14" }));
  const category = data.categories.find((row) => row.name === "Hardware PC / Monitor");
  assert.ok(category && prefill.buildingId && prefill.roomId && prefill.assetId);
  return {
    reporterName: "Mahasiswa Uji",
    reporterContact: "mahasiswa@umb.ac.id",
    buildingId: prefill.buildingId,
    roomId: prefill.roomId,
    assetId: prefill.assetId,
    categoryId: category.id,
    title: "PC 14 tidak menyala sama sekali",
    description: "PC tidak menyala sejak pagi, lampu power mati total walau kabel terpasang.",
  };
}

describe("prefill QR dari master data seed", () => {
  it("slug aset LAB208-PC-14 mengisi gedung, ruangan, dan aset", async () => {
    const data = await getReportFormData(db);
    const resolved = resolvePrefill(data, parseReportPrefill({ asset: "LAB208-PC-14" }));
    const asset = data.assets.find((row) => row.id === resolved.assetId);
    const room = data.rooms.find((row) => row.id === resolved.roomId);
    assert.equal(asset?.assetCode, "LAB208-PC-14");
    assert.equal(room?.code, "LAB-208");
    assert.equal(room?.floor, 2);
    assert.equal(resolved.notice, null);
  });

  it("kode aset dan slug ruangan juga dikenali", async () => {
    const data = await getReportFormData(db);
    const byCode = resolvePrefill(data, parseReportPrefill({ asset: "LAB208-PC-14" }));
    assert.ok(byCode.assetId);
    const byRoom = resolvePrefill(data, parseReportPrefill({ room: "LAB-208" }));
    assert.ok(byRoom.roomId);
    assert.equal(byRoom.assetId, null);
  });

  it("kode tidak dikenal memberi pemberitahuan, bukan error", async () => {
    const data = await getReportFormData(db);
    const resolved = resolvePrefill(data, parseReportPrefill({ asset: "TIDAK-ADA-99" }));
    assert.equal(resolved.assetId, null);
    assert.match(resolved.notice ?? "", /tidak dikenali/);
  });

  it("aset menang bila parameter ruangan bertentangan", async () => {
    const data = await getReportFormData(db);
    const resolved = resolvePrefill(
      data,
      parseReportPrefill({ room: "KELAS-101", asset: "LAB208-PC-14" }),
    );
    const room = data.rooms.find((row) => row.id === resolved.roomId);
    assert.equal(room?.code, "LAB-208");
    assert.match(resolved.notice ?? "", /tidak cocok/);
  });
});

describe("pembuatan tiket end-to-end", () => {
  it("membuat tiket dengan auto-routing, kode, dan log awal", async () => {
    const input = await baseInput();
    const created = await createReport(db, input, null);
    assert.match(created.ticketCode, /^UMBC-\d{4}-\d{4}$/);
    assert.equal(created.divisionName, "IT & Lab Komputer");
    assert.equal(created.priority, "TINGGI");
    assert.equal(created.status, "MENUNGGU");

    const ticket = await getPublicTicket(db, created.ticketCode);
    assert.ok(ticket);
    assert.equal(ticket.assetCode, "LAB208-PC-14");
    assert.equal(ticket.roomCode, "LAB-208");
    assert.equal(ticket.affectedCount, 1);
    assert.equal(ticket.logs.length, 1);
    assert.equal(ticket.logs[0].newStatus, "MENUNGGU");
    // Privasi: nama dan kontak pelapor tidak ada di view publik.
    assert.ok(!("reporterName" in ticket));
    assert.ok(!("reporterContact" in ticket));
    assert.equal(ticket.logs[0].actorName, "Pelapor");
  });

  it("menolak aset dari ruangan lain", async () => {
    const input = await baseInput();
    const data = await getReportFormData(db);
    const otherRoom = data.rooms.find((row) => row.code === "KELAS-101");
    assert.ok(otherRoom);
    await assert.rejects(
      () => createReport(db, { ...input, roomId: otherRoom.id, buildingId: otherRoom.buildingId }, null),
      (error: unknown) =>
        error instanceof ReportValidationError && Boolean(error.errors.assetId),
    );
  });

  it("menolak ruangan dari gedung lain", async () => {
    const input = await baseInput();
    // Denah resmi hanya 1 gedung; gedung asing apa pun harus ditolak.
    await assert.rejects(
      () =>
        createReport(
          db,
          { ...input, buildingId: "99999999-9999-4999-8999-999999999998" },
          null,
        ),
      (error: unknown) =>
        error instanceof ReportValidationError && Boolean(error.errors.roomId),
    );
  });

  it("menolak kategori yang tidak ada", async () => {
    const input = await baseInput();
    await assert.rejects(
      () =>
        createReport(
          db,
          { ...input, categoryId: "99999999-9999-4999-8999-999999999999" },
          null,
        ),
      (error: unknown) =>
        error instanceof ReportValidationError && Boolean(error.errors.categoryId),
    );
  });
});

describe("cek tiket dan umpan balik", () => {
  it("kode tidak valid dan tidak ditemukan menghasilkan null", async () => {
    assert.equal(await getPublicTicket(db, "bukan-kode"), null);
    assert.equal(await getPublicTicket(db, "UMBC-2027-9999"), null);
  });

  it("umpan balik ditolak sebelum selesai, diterima sekali setelah selesai", async () => {
    const input = await baseInput();
    const created = await createReport(db, { ...input, title: "Monitor PC 14 berkedip terus" }, null);

    assert.deepEqual(await submitTicketFeedback(db, created.ticketCode, 5, "Bagus"), {
      ok: false,
      reason: "not-resolved",
    });
    assert.deepEqual(await submitTicketFeedback(db, created.ticketCode, 9, null), {
      ok: false,
      reason: "invalid-rating",
    });

    await db
      .update(schema.tickets)
      .set({ status: "SELESAI", resolvedAt: new Date() })
      .where(eq(schema.tickets.ticketCode, created.ticketCode));

    assert.deepEqual(
      await submitTicketFeedback(db, created.ticketCode, 5, "Sudah normal lagi."),
      { ok: true },
    );
    assert.deepEqual(await submitTicketFeedback(db, created.ticketCode, 1, "Berubah"), {
      ok: false,
      reason: "already-rated",
    });

    const ticket = await getPublicTicket(db, created.ticketCode);
    assert.equal(ticket?.rating, 5);
    assert.equal(ticket?.feedback, "Sudah normal lagi.");
  });
});

describe("master data label QR", () => {
  it("memuat ruangan dan aset aktif seed termasuk LAB208-PC-14", async () => {
    const data = await getQrMasterData(db);
    assert.equal(data.rooms.length, 10);
    assert.equal(data.assets.length, 40);
    const pc14 = data.assets.find((asset) => asset.assetCode === "LAB208-PC-14");
    assert.equal(pc14?.qrCodeSlug, "LAB208-PC-14");
    assert.equal(pc14?.roomName, "Lab Komputer 208");
    assert.equal(pc14?.roomFloor, 2);
  });
});
