import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { eq } from "drizzle-orm";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { verifyStaffLogin, type StaffUser } from "@/db/auth";
import { findActiveDuplicate } from "@/db/reports";
import * as schema from "@/db/schema";
import {
  listStaffTickets,
  mutateMasterData,
  StaffActionError,
  updateStaffTicket,
} from "@/db/staff";
import { DUMMY_PASSWORD_HASH, isScryptHash } from "@/lib/auth";
import { normalizeHash, resolveHash } from "@/lib/hash-routing";
import { clientIp } from "@/lib/rate-limit";
import { submitReportWithPhoto } from "@/lib/report-submit";

describe("normalisasi hash (L7)", () => {
  it("memangkas trailing slash segmen hash", () => {
    assert.equal(normalizeHash("#tiket/"), "tiket");
    assert.equal(normalizeHash("#/tiket//"), "tiket");
    assert.equal(resolveHash("admin", "#tiket/", "ringkasan"), "tiket");
  });
});

describe("clientIp header tepercaya (M2)", () => {
  const req = (headers: Record<string, string>) =>
    new Request("https://umb-care.vercel.app/api/lapor", { headers });

  it("mengutamakan header platform, bukan entri pertama x-forwarded-for", () => {
    assert.equal(
      clientIp(
        req({
          "x-vercel-forwarded-for": "203.0.113.7",
          "x-forwarded-for": "1.2.3.4, 203.0.113.7",
        }),
      ),
      "203.0.113.7",
    );
    assert.equal(
      clientIp(req({ "x-real-ip": "203.0.113.8", "x-forwarded-for": "1.2.3.4" })),
      "203.0.113.8",
    );
    // Tanpa header platform: entri terakhir (proxy terdekat), bukan pertama.
    assert.equal(
      clientIp(req({ "x-forwarded-for": "1.2.3.4, 198.51.100.9" })),
      "198.51.100.9",
    );
    assert.equal(clientIp(req({ "x-forwarded-for": "bukan-ip" })), "unknown");
    assert.equal(clientIp(req({})), "unknown");
  });
});

describe("orkestrasi submit laporan (H2)", () => {
  it("validasi referensi berjalan sebelum upload; gagal validasi tanpa upload", async () => {
    const order: string[] = [];
    await assert.rejects(
      () =>
        submitReportWithPhoto({
          validateReferences: async () => {
            order.push("validate");
            throw new Error("ruangan tidak valid");
          },
          uploadPhoto: async () => {
            order.push("upload");
            return "tickets/2027/x.jpg";
          },
          createReport: async () => {
            order.push("create");
            return null;
          },
          deletePhoto: async () => {
            order.push("delete");
          },
        }),
      /ruangan tidak valid/,
    );
    assert.deepEqual(order, ["validate"]);
  });

  it("cleanup orphan bila createReport gagal setelah upload", async () => {
    const order: string[] = [];
    await assert.rejects(
      () =>
        submitReportWithPhoto({
          validateReferences: async () => {
            order.push("validate");
          },
          uploadPhoto: async () => {
            order.push("upload");
            return "tickets/2027/x.jpg";
          },
          createReport: async () => {
            order.push("create");
            throw new Error("db gagal");
          },
          deletePhoto: async (photoPath) => {
            order.push(`delete:${photoPath}`);
          },
        }),
      /db gagal/,
    );
    assert.deepEqual(order, [
      "validate",
      "upload",
      "create",
      "delete:tickets/2027/x.jpg",
    ]);
  });

  it("sukses: path foto diteruskan ke createReport tanpa cleanup", async () => {
    let seen: string | null = "belum";
    const result = await submitReportWithPhoto({
      validateReferences: async () => {},
      uploadPhoto: async () => "tickets/2027/y.png",
      createReport: async (photoPath) => {
        seen = photoPath;
        return "UMBC-2027-0099";
      },
      deletePhoto: async () => {
        throw new Error("tidak boleh dipanggil");
      },
    });
    assert.equal(result, "UMBC-2027-0099");
    assert.equal(seen, "tickets/2027/y.png");
  });
});

describe("dummy hash login (M2)", () => {
  it("hash dummy berformat scrypt valid", () => {
    assert.ok(isScryptHash(DUMMY_PASSWORD_HASH));
  });
});

/* ------------------------- database (PGlite) ------------------------ */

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
  await client.exec(await readSql("db/seed-demo.sql"));
  db = drizzle(client, { schema });
});

after(async () => {
  await client.close();
});

async function divisionByName(name: string) {
  const [division] = await db
    .select()
    .from(schema.divisions)
    .where(eq(schema.divisions.name, name));
  assert.ok(division);
  return division;
}

async function userByEmail(email: string) {
  const [user] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, email));
  assert.ok(user);
  return user;
}

describe("isolasi divisi teknisi (H1)", () => {
  it("teknisi hanya menerima tiket divisinya; tanpa divisi kosong; admin semua", async () => {
    const itDivision = await divisionByName("IT & Lab Komputer");
    const all = await listStaffTickets(db);
    assert.ok(all.length > 0);
    assert.ok(all.some((ticket) => ticket.divisionId !== itDivision.id));

    const scoped = await listStaffTickets(db, {
      restrictToDivisionId: itDivision.id,
    });
    assert.ok(scoped.length > 0);
    assert.ok(
      scoped.every((ticket) => ticket.divisionId === itDivision.id),
      "tidak ada tiket/PII divisi lain yang terkirim ke teknisi",
    );

    const noDivision = await listStaffTickets(db, {
      restrictToDivisionId: null,
    });
    assert.deepEqual(noDivision, []);
  });
});

describe("assignedTo saat pindah divisi (M4) + transaksi log (M3)", () => {
  it("pindah divisi mengosongkan teknisi lama; assign lintas divisi ditolak", async () => {
    const adminRow = await userByEmail("admin@umbcare.local");
    const admin: StaffUser = {
      id: adminRow.id,
      fullName: adminRow.fullName,
      email: adminRow.email,
      role: "ADMIN",
      divisionId: null,
      divisionName: null,
    };
    const itTech = await userByEmail("teknisi.it@umbcare.local");
    const networkTech = await userByEmail("teknisi.jaringan@umbcare.local");
    const networkDivision = await divisionByName("Jaringan & Wi-Fi");

    const [ticket] = await db
      .select()
      .from(schema.tickets)
      .where(eq(schema.tickets.divisionId, itTech.divisionId!))
      .limit(1);
    assert.ok(ticket);

    // Tetapkan teknisi IT, lalu pindahkan tiket ke divisi jaringan
    // tanpa assign eksplisit: penugasan lama harus kosong.
    await updateStaffTicket(db, admin, ticket.id, { assignedTo: itTech.id });
    await updateStaffTicket(db, admin, ticket.id, {
      divisionId: networkDivision.id,
    });
    const [moved] = await db
      .select()
      .from(schema.tickets)
      .where(eq(schema.tickets.id, ticket.id));
    assert.equal(moved?.divisionId, networkDivision.id);
    assert.equal(moved?.assignedTo, null);

    // Assign teknisi divisi lain secara eksplisit ditolak.
    await assert.rejects(
      () =>
        updateStaffTicket(db, admin, ticket.id, { assignedTo: itTech.id }),
      StaffActionError,
    );
    // Assign teknisi divisi yang benar diterima dan tercatat di log.
    await updateStaffTicket(db, admin, ticket.id, {
      assignedTo: networkTech.id,
    });
    const [assigned] = await db
      .select()
      .from(schema.tickets)
      .where(eq(schema.tickets.id, ticket.id));
    assert.equal(assigned?.assignedTo, networkTech.id);
    const logs = await db
      .select()
      .from(schema.ticketLogs)
      .where(eq(schema.ticketLogs.ticketId, ticket.id));
    assert.ok(logs.length >= 3);
  });
});

describe("validasi master data (L1)", () => {
  it("enum dan angka tidak valid menjadi StaffActionError ramah", async () => {
    const [building] = await db.select().from(schema.buildings).limit(1);
    assert.ok(building);
    await assert.rejects(
      () =>
        mutateMasterData(db, "room", "create", {
          buildingId: building.id,
          code: "R-UJI",
          name: "Ruang Uji",
          floor: 1,
          roomType: "BUKAN_TIPE",
          qrCodeSlug: "R-UJI",
        }),
      (error: unknown) =>
        error instanceof StaffActionError && /Tipe ruangan/.test(error.message),
    );
    await assert.rejects(
      () =>
        mutateMasterData(db, "building", "create", {
          code: "G-UJI",
          name: "Gedung Uji",
          floors: "bukan-angka",
        }),
      (error: unknown) =>
        error instanceof StaffActionError && /Jumlah lantai/.test(error.message),
    );
    await assert.rejects(
      () =>
        mutateMasterData(db, "asset", "create", {
          roomId: "bukan-uuid",
          assetCode: "ASET-UJI",
          name: "Aset Uji",
          assetType: "PC",
          qrCodeSlug: "ASET-UJI",
          status: "AKTIF",
        }),
      (error: unknown) =>
        error instanceof StaffActionError && error.status === 400,
    );
  });
});

describe("respons duplikat minimal (M1)", () => {
  it("findActiveDuplicate tidak mengembalikan judul/PII", async () => {
    const [ticket] = await db
      .select()
      .from(schema.tickets)
      .where(eq(schema.tickets.status, "MENUNGGU"))
      .limit(1);
    assert.ok(ticket);
    const duplicate = await findActiveDuplicate(
      db,
      ticket.roomId,
      ticket.assetId,
    );
    if (duplicate) {
      assert.deepEqual(Object.keys(duplicate).sort(), [
        "affectedCount",
        "status",
        "ticketCode",
      ]);
    }
  });
});

describe("login akun tidak dikenal (M2)", () => {
  it("mengembalikan null (jalur dummy) tanpa membocorkan keberadaan akun", async () => {
    const result = await verifyStaffLogin(
      db,
      "tidak-ada@umb.ac.id",
      "password-apa-pun",
    );
    assert.equal(result, null);
  });
});
