import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { eq } from "drizzle-orm";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import {
  createReport,
  findActiveDuplicate,
  getQrMasterData,
  getReportFormData,
  incrementAffectedCount,
  resolvePrefill,
} from "@/db/reports";
import * as schema from "@/db/schema";
import {
  addAffected,
  hasAffected,
  parseAffectedCookie,
  serializeAffectedCookie,
} from "@/lib/affected-cookie";
import { findPcAsset, matchPcAsset, parsePcQr } from "@/lib/qr-scan";
import { parseReportPrefill } from "@/lib/report";

describe("parsePcQr", () => {
  it("menerima URL penuh dan relatif stiker PC", () => {
    assert.equal(
      parsePcQr("https://umb-care.vercel.app/lapor?asset=LAB208-PC-14"),
      "LAB208-PC-14",
    );
    assert.equal(parsePcQr("/lapor?asset=LAB209-PC-01"), "LAB209-PC-01");
    assert.equal(
      parsePcQr("https://umb-care.vercel.app/lapor?room=LAB-208&asset=lab208-pc-14"),
      "LAB208-PC-14",
    );
  });

  it("menerima query mentah, kode mentah, dan slug tanpa hubung", () => {
    assert.equal(parsePcQr("asset=LAB208-PC-14"), "LAB208-PC-14");
    assert.equal(parsePcQr("?asset=LAB208-PC-14"), "LAB208-PC-14");
    assert.equal(parsePcQr("LAB208-PC-14"), "LAB208-PC-14");
    assert.equal(parsePcQr("LAB208-PC14"), "LAB208-PC-14");
    assert.equal(parsePcQr(" lab209-pc7 "), "LAB209-PC-07");
  });

  it("menerima format stiker lama LAB1/LAB2", () => {
    assert.equal(parsePcQr("LAB1-PC-14"), "LAB1-PC-14");
    assert.equal(parsePcQr("LAB1-PC14"), "LAB1-PC-14");
    assert.equal(parsePcQr("/lapor?asset=LAB2-PC03"), "LAB2-PC-03");
  });

  it("menolak sampah, path traversal, path lain, dan yang terlalu panjang", () => {
    for (const raw of [
      "",
      "   ",
      "halo dunia",
      "../etc/passwd",
      "/lapor?asset=../LAB208-PC-14",
      "https://umb-care.vercel.app/admin?asset=LAB208-PC-14",
      "javascript:alert(1)",
      "LAB208-PC-00",
      "LAB208-PC-123",
      "LAB999-PC-14",
      "LAB-208",
      "A".repeat(301),
      `https://umb-care.vercel.app/lapor?asset=${"A".repeat(290)}`,
    ]) {
      assert.equal(parsePcQr(raw), null, raw);
    }
  });

  it("mencocokkan aset termasuk alias lama dan mendeteksi lab sebelah", () => {
    const assets = [
      {
        id: "a208-14",
        roomId: "lab-208",
        assetCode: "LAB208-PC-14",
        qrCodeSlug: "LAB208-PC-14",
      },
      {
        id: "a209-14",
        roomId: "lab-209",
        assetCode: "LAB209-PC-14",
        qrCodeSlug: "LAB209-PC-14",
      },
    ];
    assert.equal(findPcAsset(assets, "LAB208-PC-14")?.id, "a208-14");
    // Stiker lama LAB1 adalah lab pertama, kini LAB-208.
    assert.equal(findPcAsset(assets, "LAB1-PC-14")?.id, "a208-14");
    assert.equal(findPcAsset(assets, "LAB2-PC-14")?.id, "a209-14");
    assert.equal(findPcAsset(assets, "LAB208-PC-99"), null);

    assert.equal(matchPcAsset(assets, "LAB208-PC-14", "lab-208")?.sameRoom, true);
    assert.equal(matchPcAsset(assets, "LAB209-PC-14", "lab-208")?.sameRoom, false);
    assert.equal(matchPcAsset(assets, "LAB208-PC-99", "lab-208"), null);
  });
});

describe("cookie terdampak", () => {
  it("parse/serialize roundtrip tanpa duplikat", () => {
    const codes = addAffected(
      addAffected([], "UMBC-2027-0001"),
      "umbc-2027-0001",
    );
    assert.deepEqual(codes, ["UMBC-2027-0001"]);
    const serialized = serializeAffectedCookie([
      ...codes,
      "UMBC-2027-0002",
      "bukan-kode",
    ]);
    assert.deepEqual(parseAffectedCookie(serialized), [
      "UMBC-2027-0001",
      "UMBC-2027-0002",
    ]);
    assert.equal(hasAffected(codes, "UMBC-2027-0001"), true);
    assert.equal(hasAffected(codes, "UMBC-2027-0002"), false);
  });

  it("nilai rusak menjadi array kosong", () => {
    assert.deepEqual(parseAffectedCookie(null), []);
    assert.deepEqual(parseAffectedCookie(""), []);
    assert.deepEqual(parseAffectedCookie("bukan-json"), []);
    assert.deepEqual(parseAffectedCookie('{"a":1}'), []);
    assert.deepEqual(parseAffectedCookie('["sampah", 42]'), []);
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
  await client.exec(await readSql("db/migrations/0003_affected_count.sql"));
  // Migrasi 0003 idempoten.
  await client.exec(await readSql("db/migrations/0003_affected_count.sql"));

  // Master lama generik seperti database produksi sebelum denah resmi:
  // seed baru harus menonaktifkannya, bukan menghapusnya.
  await client.exec(`
    INSERT INTO buildings (code, name, floors) VALUES ('GD-A', 'Gedung A', 3);
    INSERT INTO rooms (building_id, code, name, floor, room_type, qr_code_slug)
    SELECT id, 'LAB-KOM-1', 'Lab Komputer 1', 1, 'LAB_KOMPUTER', 'LAB1'
    FROM buildings WHERE code = 'GD-A';
    INSERT INTO rooms (building_id, code, name, floor, room_type, qr_code_slug)
    SELECT id, 'R-101', 'Ruang Kelas 101', 1, 'KELAS', 'R101'
    FROM buildings WHERE code = 'GD-A';
    INSERT INTO assets (room_id, asset_code, name, asset_type, specs, qr_code_slug)
    SELECT id, 'LAB1-PC-14', 'PC Praktikum 14', 'PC', 'Core i5', 'LAB1-PC14'
    FROM rooms WHERE code = 'LAB-KOM-1';
    INSERT INTO assets (room_id, asset_code, name, asset_type, specs, qr_code_slug)
    SELECT id, 'R101-PRJ-01', 'Proyektor Ruang Kelas 101', 'PROYEKTOR', 'Full HD', 'R101-PRJ01'
    FROM rooms WHERE code = 'R-101';
  `);

  await client.exec(await readSql("db/seed.sql"));
  db = drizzle(client, { schema });
});

after(async () => {
  await client.close();
});

describe("seed denah resmi di atas data lama", () => {
  it("satu gedung utama 2 lantai dengan 10 ruangan aktif per denah", async () => {
    const buildings = await db.select().from(schema.buildings);
    const utama = buildings.find((row) => row.code === "GEDUNG-UTAMA");
    assert.ok(utama);
    assert.equal(utama.name, "Gedung Utama Universitas Mayasari Bakti");
    assert.equal(utama.floors, 2);

    const rooms = await db.select().from(schema.rooms);
    const active = rooms.filter((room) => room.isActive);
    assert.equal(active.length, 10);
    assert.deepEqual(
      active
        .filter((room) => room.floor === 2)
        .map((room) => room.code)
        .sort(),
      ["LAB-208", "LAB-209", "R-DEKAN-FI", "R-MARKETING", "R-SERVER"],
    );
    assert.deepEqual(
      active
        .filter((room) => room.floor === 1)
        .map((room) => room.code)
        .sort(),
      ["KELAS-101", "KORIDOR-L1", "LOBI", "PERPUSTAKAAN", "TOILET-L1"],
    );
    for (const room of active) {
      assert.equal(room.qrCodeSlug, room.code);
      assert.equal(room.buildingId, utama.id);
    }
  });

  it("40 PC aktif, 20 per lab, slug sama dengan kode aset", async () => {
    const assets = await db.select().from(schema.assets);
    const active = assets.filter((asset) => asset.isActive);
    assert.equal(active.length, 40);
    assert.equal(
      active.filter((asset) => asset.assetCode.startsWith("LAB208-PC-")).length,
      20,
    );
    assert.equal(
      active.filter((asset) => asset.assetCode.startsWith("LAB209-PC-")).length,
      20,
    );
    for (const asset of active) {
      assert.equal(asset.qrCodeSlug, asset.assetCode);
      assert.equal(asset.assetType, "PC");
    }
  });

  it("master lama generik nonaktif, tidak terhapus, dan tidak ditawarkan", async () => {
    const rooms = await db.select().from(schema.rooms);
    assert.equal(rooms.find((room) => room.code === "LAB-KOM-1")?.isActive, false);
    assert.equal(rooms.find((room) => room.code === "R-101")?.isActive, false);
    const assets = await db.select().from(schema.assets);
    assert.equal(
      assets.find((asset) => asset.assetCode === "LAB1-PC-14")?.isActive,
      false,
    );
    assert.equal(
      assets.find((asset) => asset.assetCode === "R101-PRJ-01")?.isActive,
      false,
    );

    const formData = await getReportFormData(db);
    assert.equal(formData.rooms.length, 10);
    assert.equal(formData.assets.length, 40);
    // Urut lantai lalu kode.
    assert.equal(formData.rooms[0]?.floor, 1);
    assert.equal(formData.rooms.at(-1)?.floor, 2);

    const qrData = await getQrMasterData(db);
    assert.equal(qrData.rooms.length, 10);
    assert.equal(qrData.assets.length, 40);

    // QR lama jatuh ke pilihan manual + pemberitahuan.
    const resolved = resolvePrefill(
      formData,
      parseReportPrefill({ asset: "LAB1-PC14" }),
    );
    assert.equal(resolved.assetId, null);
    assert.equal(resolved.roomId, null);
    assert.match(resolved.notice ?? "", /tidak dikenali/);
  });

  it("seed aman dijalankan ulang tanpa menggandakan master aktif", async () => {
    await client.exec(await readSql("db/seed.sql"));
    const formData = await getReportFormData(db);
    assert.equal(formData.rooms.length, 10);
    assert.equal(formData.assets.length, 40);
  });
});

describe("incrementAffectedCount", () => {
  it("naik sekali per panggilan pada tiket aktif dan ikut di duplikat", async () => {
    const data = await getReportFormData(db);
    const prefill = resolvePrefill(
      data,
      parseReportPrefill({ asset: "LAB208-PC-14" }),
    );
    const category = data.categories.find(
      (row) => row.name === "Hardware PC / Monitor",
    );
    assert.ok(category && prefill.buildingId && prefill.roomId && prefill.assetId);
    const created = await createReport(
      db,
      {
        reporterName: "Mahasiswa Uji",
        reporterContact: "uji@umb.ac.id",
        buildingId: prefill.buildingId,
        roomId: prefill.roomId,
        assetId: prefill.assetId,
        categoryId: category.id,
        title: "PC 14 tidak menyala sama sekali",
        description:
          "PC tidak menyala sejak pagi, lampu power mati total walau kabel terpasang.",
      },
      null,
    );

    assert.deepEqual(await incrementAffectedCount(db, created.ticketCode), {
      ok: true,
      ticketCode: created.ticketCode,
      affectedCount: 2,
    });
    assert.deepEqual(await incrementAffectedCount(db, created.ticketCode), {
      ok: true,
      ticketCode: created.ticketCode,
      affectedCount: 3,
    });

    const duplicate = await findActiveDuplicate(
      db,
      prefill.roomId,
      prefill.assetId,
    );
    assert.equal(duplicate?.ticketCode, created.ticketCode);
    assert.equal(duplicate?.affectedCount, 3);

    // Tanpa log timeline tambahan: hanya log awal pembuatan tiket.
    const logs = await db.select().from(schema.ticketLogs);
    assert.equal(logs.length, 1);
  });

  it("menolak tiket non-aktif dan tidak ditemukan", async () => {
    const [ticket] = await db.select().from(schema.tickets).limit(1);
    assert.ok(ticket);
    await db
      .update(schema.tickets)
      .set({ status: "SELESAI", resolvedAt: new Date() })
      .where(eq(schema.tickets.id, ticket.id));

    const result = await incrementAffectedCount(db, ticket.ticketCode);
    assert.equal(result.ok, false);
    if (!result.ok && result.reason === "not-active") {
      assert.equal(result.affectedCount, 3);
      assert.equal(result.status, "SELESAI");
    } else {
      assert.fail("harus not-active");
    }

    assert.deepEqual(await incrementAffectedCount(db, "UMBC-2027-9999"), {
      ok: false,
      reason: "not-found",
    });
    assert.deepEqual(await incrementAffectedCount(db, "bukan-kode"), {
      ok: false,
      reason: "not-found",
    });
  });

  it("constraint menolak affected_count di bawah 1", async () => {
    await assert.rejects(() =>
      client.query(`UPDATE tickets SET affected_count = 0`),
    );
  });
});
