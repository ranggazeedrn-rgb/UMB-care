import { and, asc, desc, eq, sql } from "drizzle-orm";
import {
  ASSET_STATUSES,
  ASSET_TYPES,
  ROOM_TYPES,
  type AssetStatus,
  type AssetType,
  type RoomType,
  type TicketPriority,
  type TicketStatus,
  type TriageStatus,
} from "@/types/domain";
import { isUuid } from "@/lib/report";
import type { StaffUser } from "./auth";
import type { AnyDb } from "./reports";
import {
  assets,
  buildings,
  categories,
  divisions,
  rooms,
  ticketLogs,
  tickets,
  users,
} from "./schema";

/**
 * Query dan mutasi workspace teknisi + dashboard admin.
 * Semua otorisasi ditegakkan di sini (server), bukan hanya di UI:
 * teknisi hanya mengubah tiket divisinya, admin boleh semua.
 */

export class StaffActionError extends Error {
  readonly status: number;
  constructor(message: string, status = 422) {
    super(message);
    this.name = "StaffActionError";
    this.status = status;
  }
}

export interface StaffTicket {
  id: string;
  ticketCode: string;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  affectedCount: number;
  categoryName: string;
  divisionId: string;
  divisionName: string;
  buildingName: string;
  roomName: string;
  roomCode: string;
  assetCode: string | null;
  reporterName: string;
  reporterContact: string | null;
  assignedTo: string | null;
  assigneeName: string | null;
  /** Keberadaan foto saja; URL storage tidak dikirim ke klien (proxy). */
  hasReportPhoto: boolean;
  resolutionNote: string | null;
  hasResolutionPhoto: boolean;
  triageStatus: TriageStatus | null;
  triageReason: string | null;
  triageSuggestedPriority: TicketPriority | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

/**
 * Daftar tiket petugas. `restrictToDivisionId` adalah batas server:
 * undefined = semua divisi (admin), string = hanya divisi itu
 * (teknisi), null = teknisi tanpa divisi sehingga daftar kosong jujur.
 * Tiket dan PII divisi lain tidak pernah dikirim ke klien teknisi.
 */
export async function listStaffTickets(
  db: AnyDb,
  options: { restrictToDivisionId?: string | null } = {},
): Promise<StaffTicket[]> {
  if (options.restrictToDivisionId === null) return [];
  const rows = await db
    .select({
      id: tickets.id,
      ticketCode: tickets.ticketCode,
      title: tickets.title,
      description: tickets.description,
      status: tickets.status,
      priority: tickets.priority,
      affectedCount: tickets.affectedCount,
      categoryName: categories.name,
      divisionId: tickets.divisionId,
      divisionName: divisions.name,
      buildingName: buildings.name,
      roomName: rooms.name,
      roomCode: rooms.code,
      assetCode: assets.assetCode,
      reporterName: tickets.reporterName,
      reporterContact: tickets.reporterContact,
      assignedTo: tickets.assignedTo,
      assigneeName: users.fullName,
      photoUrl: tickets.photoUrl,
      resolutionNote: tickets.resolutionNote,
      resolutionPhotoUrl: tickets.resolutionPhotoUrl,
      triageStatus: tickets.triageStatus,
      triageReason: tickets.triageReason,
      triageSuggestedPriority: tickets.triageSuggestedPriority,
      createdAt: tickets.createdAt,
      updatedAt: tickets.updatedAt,
      resolvedAt: tickets.resolvedAt,
    })
    .from(tickets)
    .innerJoin(categories, eq(tickets.categoryId, categories.id))
    .innerJoin(divisions, eq(tickets.divisionId, divisions.id))
    .innerJoin(rooms, eq(tickets.roomId, rooms.id))
    .innerJoin(buildings, eq(rooms.buildingId, buildings.id))
    .leftJoin(assets, eq(tickets.assetId, assets.id))
    .leftJoin(users, eq(tickets.assignedTo, users.id))
    .where(
      options.restrictToDivisionId
        ? eq(tickets.divisionId, options.restrictToDivisionId)
        : undefined,
    )
    .orderBy(desc(tickets.createdAt))
    .limit(500);
  return rows.map(({ photoUrl, resolutionPhotoUrl, ...row }) => ({
    ...row,
    hasReportPhoto: photoUrl !== null,
    hasResolutionPhoto: resolutionPhotoUrl !== null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
  }));
}

export interface TechnicianOption {
  id: string;
  fullName: string;
  divisionId: string | null;
  divisionName: string | null;
}

export async function listTechnicians(
  db: AnyDb,
): Promise<TechnicianOption[]> {
  return db
    .select({
      id: users.id,
      fullName: users.fullName,
      divisionId: users.divisionId,
      divisionName: divisions.name,
    })
    .from(users)
    .leftJoin(divisions, eq(users.divisionId, divisions.id))
    .where(and(eq(users.role, "TEKNISI"), eq(users.isActive, true)))
    .orderBy(asc(users.fullName));
}

export async function listDivisions(db: AnyDb) {
  return db
    .select({ id: divisions.id, name: divisions.name })
    .from(divisions)
    .orderBy(asc(divisions.name));
}

/* ------------------------- transisi status ------------------------- */

/**
 * Transisi yang sah. Teknisi menggerakkan tiket kerja; admin juga boleh
 * menolak (DITOLAK) dan membuka kembali tiket selesai/ditolak.
 */
const TECHNICIAN_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  MENUNGGU: ["DIPROSES", "MENUNGGU_SPAREPART"],
  DIPROSES: ["MENUNGGU_SPAREPART", "SELESAI", "MENUNGGU"],
  MENUNGGU_SPAREPART: ["DIPROSES", "SELESAI"],
  SELESAI: [],
  DITOLAK: [],
};

const ADMIN_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  MENUNGGU: ["DIPROSES", "MENUNGGU_SPAREPART", "DITOLAK"],
  DIPROSES: ["MENUNGGU_SPAREPART", "SELESAI", "MENUNGGU", "DITOLAK"],
  MENUNGGU_SPAREPART: ["DIPROSES", "SELESAI", "DITOLAK"],
  SELESAI: ["DIPROSES"],
  DITOLAK: ["MENUNGGU"],
};

export function allowedTransitions(
  role: StaffUser["role"],
  from: TicketStatus,
): TicketStatus[] {
  return (role === "ADMIN" ? ADMIN_TRANSITIONS : TECHNICIAN_TRANSITIONS)[
    from
  ];
}

type StaffTx = Parameters<Parameters<AnyDb["transaction"]>[0]>[0];

/**
 * Memuat tiket di dalam transaksi dengan SELECT ... FOR UPDATE agar
 * baca-validasi-update-log tidak saling menimpa (lost update) saat dua
 * petugas mengubah tiket yang sama bersamaan.
 */
async function loadTicketForActor(tx: StaffTx, actor: StaffUser, ticketId: string) {
  const rows = await tx
    .select()
    .from(tickets)
    .where(eq(tickets.id, ticketId))
    .limit(1)
    .for("update");
  const ticket = rows[0];
  if (!ticket) throw new StaffActionError("Tiket tidak ditemukan.", 404);
  if (actor.role === "TEKNISI" && ticket.divisionId !== actor.divisionId) {
    throw new StaffActionError(
      "Tiket ini milik divisi lain; teknisi hanya bisa mengubah tiket divisinya.",
      403,
    );
  }
  return ticket;
}

export interface TicketUpdateInput {
  status?: TicketStatus;
  resolutionNote?: string | null;
  resolutionPhotoUrl?: string | null;
  /** Admin saja. */
  assignedTo?: string | null;
  priority?: TicketPriority;
  divisionId?: string;
}

/**
 * Memperbarui tiket dan mencatat ticket_logs secara atomik: seluruh
 * baca (FOR UPDATE), validasi transisi/otorisasi/penugasan, update, dan
 * insert log berada dalam satu transaksi pendek, jadi timeline publik
 * selalu akurat terhadap perubahan yang benar-benar terjadi.
 */
export async function updateStaffTicket(
  db: AnyDb,
  actor: StaffUser,
  ticketId: string,
  input: TicketUpdateInput,
): Promise<void> {
  await db.transaction(async (tx) => {
    const ticket = await loadTicketForActor(tx, actor, ticketId);

    if (
      actor.role !== "ADMIN" &&
      (input.assignedTo !== undefined ||
        input.priority !== undefined ||
        input.divisionId !== undefined)
    ) {
      throw new StaffActionError(
        "Assign teknisi dan eskalasi prioritas/divisi hanya untuk admin.",
        403,
      );
    }

    const nextStatus = input.status ?? ticket.status;
    if (nextStatus !== ticket.status) {
      if (!allowedTransitions(actor.role, ticket.status).includes(nextStatus)) {
        throw new StaffActionError(
          `Status tidak bisa berpindah dari ${ticket.status} ke ${nextStatus}.`,
        );
      }
    }
    if (
      nextStatus === "SELESAI" &&
      !(input.resolutionNote ?? ticket.resolutionNote)?.trim()
    ) {
      throw new StaffActionError(
        "Isi catatan penyelesaian sebelum menandai tiket selesai.",
      );
    }
    if (nextStatus === "DITOLAK" && !input.resolutionNote?.trim()) {
      throw new StaffActionError(
        "Isi alasan penolakan pada catatan penyelesaian agar pelapor tahu sebabnya.",
      );
    }

    const finalDivisionId = input.divisionId ?? ticket.divisionId;
    if (input.divisionId && input.divisionId !== ticket.divisionId) {
      const rows = await tx
        .select({ id: divisions.id })
        .from(divisions)
        .where(eq(divisions.id, input.divisionId))
        .limit(1);
      if (!rows[0]) throw new StaffActionError("Divisi tujuan tidak ditemukan.");
    }

    // Penanggung jawab akhir harus teknisi aktif di divisi akhir tiket.
    // Pindah divisi tanpa assign eksplisit mengosongkan penugasan lama
    // kecuali teknisi lama memang berada di divisi baru.
    const verifyAssignee = async (userId: string) => {
      const rows = await tx
        .select({
          id: users.id,
          role: users.role,
          isActive: users.isActive,
          divisionId: users.divisionId,
        })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      const assignee = rows[0];
      return Boolean(
        assignee &&
          assignee.role === "TEKNISI" &&
          assignee.isActive &&
          assignee.divisionId === finalDivisionId,
      );
    };

    let finalAssignedTo: string | null;
    if (input.assignedTo !== undefined) {
      if (input.assignedTo && !(await verifyAssignee(input.assignedTo))) {
        throw new StaffActionError(
          "Teknisi tujuan tidak ditemukan, nonaktif, atau bukan teknisi divisi tiket ini.",
        );
      }
      finalAssignedTo = input.assignedTo;
    } else if (
      ticket.assignedTo &&
      finalDivisionId !== ticket.divisionId &&
      !(await verifyAssignee(ticket.assignedTo))
    ) {
      finalAssignedTo = null;
    } else {
      finalAssignedTo = ticket.assignedTo;
    }

    const noteParts: string[] = [];
    if (nextStatus !== ticket.status) {
      noteParts.push(
        nextStatus === "SELESAI"
          ? "Perbaikan selesai."
          : nextStatus === "DITOLAK"
            ? "Tiket ditolak admin."
            : `Status diubah menjadi ${nextStatus}.`,
      );
    }
    if (input.resolutionNote?.trim()) noteParts.push(input.resolutionNote.trim());
    if (input.priority && input.priority !== ticket.priority) {
      noteParts.push(`Prioritas dieskalasi menjadi ${input.priority}.`);
    }
    if (input.divisionId && input.divisionId !== ticket.divisionId) {
      noteParts.push("Tiket dialihkan ke divisi lain oleh admin.");
    }
    if (finalAssignedTo !== ticket.assignedTo) {
      noteParts.push(
        finalAssignedTo
          ? "Teknisi penanggung jawab ditetapkan."
          : "Penugasan teknisi dilepas.",
      );
    }

    await tx
      .update(tickets)
      .set({
        status: nextStatus,
        resolutionNote:
          input.resolutionNote !== undefined
            ? input.resolutionNote?.trim() || null
            : ticket.resolutionNote,
        resolutionPhotoUrl:
          input.resolutionPhotoUrl !== undefined
            ? input.resolutionPhotoUrl
            : ticket.resolutionPhotoUrl,
        assignedTo: finalAssignedTo,
        priority: input.priority ?? ticket.priority,
        divisionId: finalDivisionId,
        resolvedAt:
          nextStatus === "SELESAI"
            ? (ticket.resolvedAt ?? new Date())
            : nextStatus === "DITOLAK"
              ? ticket.resolvedAt
              : null,
      })
      .where(eq(tickets.id, ticket.id));

    await tx.insert(ticketLogs).values({
      ticketId: ticket.id,
      actorId: actor.id,
      actorName: actor.fullName,
      previousStatus: ticket.status,
      newStatus: nextStatus,
      note: noteParts.join(" ") || "Tiket diperbarui petugas.",
    });
  });
}

/* --------------------------- ringkasan ----------------------------- */

export interface AdminSummary {
  total: number;
  selesai: number;
  diproses: number;
  menunggu: number;
  ditolak: number;
  /** Rata-rata jam created→resolved untuk tiket SELESAI; null bila belum ada. */
  mttrHours: number | null;
  perMonth: { month: string; total: number }[];
  perDivision: { divisionName: string; total: number }[];
  topRooms: { roomName: string; roomCode: string; total: number }[];
  topAssets: { assetCode: string; assetName: string; total: number }[];
}

export async function getAdminSummary(db: AnyDb): Promise<AdminSummary> {
  const [statusRows, mttrRows, monthRows, divisionRows, roomRows, assetRows] =
    await Promise.all([
      db
        .select({ status: tickets.status, total: sql<number>`count(*)::int` })
        .from(tickets)
        .groupBy(tickets.status),
      db
        .select({
          hours: sql<number | null>`avg(extract(epoch from (${tickets.resolvedAt} - ${tickets.createdAt})) / 3600)`,
        })
        .from(tickets)
        .where(
          and(eq(tickets.status, "SELESAI"), sql`${tickets.resolvedAt} IS NOT NULL`),
        ),
      db
        .select({
          month: sql<string>`to_char(date_trunc('month', ${tickets.createdAt}), 'YYYY-MM')`,
          total: sql<number>`count(*)::int`,
        })
        .from(tickets)
        .groupBy(sql`date_trunc('month', ${tickets.createdAt})`)
        .orderBy(sql`date_trunc('month', ${tickets.createdAt}) desc`)
        .limit(6),
      db
        .select({ divisionName: divisions.name, total: sql<number>`count(*)::int` })
        .from(tickets)
        .innerJoin(divisions, eq(tickets.divisionId, divisions.id))
        .groupBy(divisions.name)
        .orderBy(desc(sql`count(*)`)),
      db
        .select({
          roomName: rooms.name,
          roomCode: rooms.code,
          total: sql<number>`count(*)::int`,
        })
        .from(tickets)
        .innerJoin(rooms, eq(tickets.roomId, rooms.id))
        .groupBy(rooms.name, rooms.code)
        .orderBy(desc(sql`count(*)`))
        .limit(5),
      db
        .select({
          assetCode: assets.assetCode,
          assetName: assets.name,
          total: sql<number>`count(*)::int`,
        })
        .from(tickets)
        .innerJoin(assets, eq(tickets.assetId, assets.id))
        .groupBy(assets.assetCode, assets.name)
        .orderBy(desc(sql`count(*)`))
        .limit(5),
    ]);

  const byStatus = new Map(statusRows.map((row) => [row.status, row.total]));
  const mttr = mttrRows[0]?.hours;
  return {
    total: statusRows.reduce((sum, row) => sum + row.total, 0),
    selesai: byStatus.get("SELESAI") ?? 0,
    diproses:
      (byStatus.get("DIPROSES") ?? 0) + (byStatus.get("MENUNGGU_SPAREPART") ?? 0),
    menunggu: byStatus.get("MENUNGGU") ?? 0,
    ditolak: byStatus.get("DITOLAK") ?? 0,
    mttrHours: mttr === null || mttr === undefined ? null : Number(mttr),
    perMonth: [...monthRows].reverse(),
    perDivision: divisionRows,
    topRooms: roomRows,
    topAssets: assetRows,
  };
}

/* ------------------------- master data CRUD ------------------------ */

export interface MasterData {
  buildings: { id: string; code: string; name: string; floors: number }[];
  rooms: {
    id: string;
    buildingId: string;
    buildingName: string;
    code: string;
    name: string;
    floor: number;
    roomType: RoomType;
    qrCodeSlug: string;
    isActive: boolean;
  }[];
  assets: {
    id: string;
    roomId: string;
    roomName: string;
    roomCode: string;
    assetCode: string;
    name: string;
    assetType: AssetType;
    specs: string | null;
    qrCodeSlug: string;
    status: AssetStatus;
    isActive: boolean;
  }[];
}

export async function getMasterData(db: AnyDb): Promise<MasterData> {
  const [buildingRows, roomRows, assetRows] = await Promise.all([
    db.select().from(buildings).orderBy(asc(buildings.code)),
    db
      .select({
        id: rooms.id,
        buildingId: rooms.buildingId,
        buildingName: buildings.name,
        code: rooms.code,
        name: rooms.name,
        floor: rooms.floor,
        roomType: rooms.roomType,
        qrCodeSlug: rooms.qrCodeSlug,
        isActive: rooms.isActive,
      })
      .from(rooms)
      .innerJoin(buildings, eq(rooms.buildingId, buildings.id))
      // Admin melihat semua master, termasuk yang nonaktif (denah lama),
      // agar bisa diaudit/diaktifkan lagi; form & QR yang memfilter aktif.
      .orderBy(asc(rooms.floor), asc(rooms.code)),
    db
      .select({
        id: assets.id,
        roomId: assets.roomId,
        roomName: rooms.name,
        roomCode: rooms.code,
        assetCode: assets.assetCode,
        name: assets.name,
        assetType: assets.assetType,
        specs: assets.specs,
        qrCodeSlug: assets.qrCodeSlug,
        status: assets.status,
        isActive: assets.isActive,
      })
      .from(assets)
      .innerJoin(rooms, eq(assets.roomId, rooms.id))
      .orderBy(asc(assets.assetCode)),
  ]);
  return {
    buildings: buildingRows.map(({ id, code, name, floors }) => ({
      id,
      code,
      name,
      floors,
    })),
    rooms: roomRows,
    assets: assetRows,
  };
}

function requiredText(value: unknown, label: string, max: number): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) throw new StaffActionError(`${label} wajib diisi.`);
  if (text.length > max) {
    throw new StaffActionError(`${label} maksimal ${max} karakter.`);
  }
  return text;
}

function slugText(value: unknown, label: string): string {
  const slug = requiredText(value, label, 100).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-]*$/.test(slug)) {
    throw new StaffActionError(
      `${label} hanya boleh huruf, angka, dan tanda hubung.`,
    );
  }
  return slug;
}

function intField(
  value: unknown,
  label: string,
  range: { min: number; max: number },
): number {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : Number.NaN;
  if (!Number.isInteger(parsed) || parsed < range.min || parsed > range.max) {
    throw new StaffActionError(
      `${label} harus bilangan bulat antara ${range.min} dan ${range.max}.`,
      422,
    );
  }
  return parsed;
}

/** Validasi enum master data sebelum query; bukan cast paksa ke DB. */
function enumField<T extends string>(
  value: unknown,
  label: string,
  allowed: readonly T[],
): T {
  const text = typeof value === "string" ? value.trim() : "";
  if (!(allowed as readonly string[]).includes(text)) {
    throw new StaffActionError(
      `${label} tidak dikenal. Pilihan yang sah: ${allowed.join(", ")}.`,
      422,
    );
  }
  return text as T;
}

function uuidField(value: unknown, label: string): string {
  const text = requiredText(value, label, 64);
  if (!isUuid(text)) {
    throw new StaffActionError(`${label} tidak valid.`, 400);
  }
  return text;
}

function booleanField(value: unknown, label: string): boolean | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "boolean") {
    throw new StaffActionError(`${label} harus bernilai benar atau salah.`, 422);
  }
  return value;
}

export type MasterEntity = "building" | "room" | "asset";

/**
 * CRUD master data admin. Hapus ditolak bila masih direferensikan
 * (ruangan/aset pada tiket, gedung berisi ruangan) agar riwayat tiket
 * dan stiker QR tidak rusak; nonaktifkan aset sebagai gantinya.
 */
export async function mutateMasterData(
  db: AnyDb,
  entity: MasterEntity,
  action: "create" | "update" | "delete",
  payload: Record<string, unknown>,
): Promise<void> {
  try {
    if (entity === "building") {
      if (action === "create") {
        await db.insert(buildings).values({
          code: requiredText(payload.code, "Kode gedung", 20).toUpperCase(),
          name: requiredText(payload.name, "Nama gedung", 120),
          floors: intField(payload.floors ?? 1, "Jumlah lantai", { min: 1, max: 50 }),
        });
      } else if (action === "update") {
        const id = uuidField(payload.id, "ID gedung");
        await db
          .update(buildings)
          .set({
            code: requiredText(payload.code, "Kode gedung", 20).toUpperCase(),
            name: requiredText(payload.name, "Nama gedung", 120),
            floors: intField(payload.floors ?? 1, "Jumlah lantai", { min: 1, max: 50 }),
          })
          .where(eq(buildings.id, id));
      } else {
        const id = uuidField(payload.id, "ID gedung");
        const used = await db
          .select({ id: rooms.id })
          .from(rooms)
          .where(eq(rooms.buildingId, id))
          .limit(1);
        if (used[0]) {
          throw new StaffActionError(
            "Gedung masih berisi ruangan, jadi tidak bisa dihapus. Pindahkan atau hapus ruangannya dulu.",
          );
        }
        await db.delete(buildings).where(eq(buildings.id, id));
      }
      return;
    }

    if (entity === "room") {
      if (action === "delete") {
        const id = uuidField(payload.id, "ID ruangan");
        const [ticketUse, assetUse] = await Promise.all([
          db.select({ id: tickets.id }).from(tickets).where(eq(tickets.roomId, id)).limit(1),
          db.select({ id: assets.id }).from(assets).where(eq(assets.roomId, id)).limit(1),
        ]);
        if (ticketUse[0] || assetUse[0]) {
          throw new StaffActionError(
            "Ruangan masih dipakai tiket atau aset, jadi tidak bisa dihapus agar riwayat dan label QR tetap utuh.",
          );
        }
        await db.delete(rooms).where(eq(rooms.id, id));
        return;
      }
      const values = {
        ...(booleanField(payload.isActive, "Status aktif") !== undefined
          ? { isActive: payload.isActive as boolean }
          : {}),
        buildingId: uuidField(payload.buildingId, "Gedung"),
        code: requiredText(payload.code, "Kode ruangan", 30).toUpperCase(),
        name: requiredText(payload.name, "Nama ruangan", 120),
        floor: intField(payload.floor ?? 1, "Lantai", { min: -5, max: 50 }),
        roomType: enumField(payload.roomType, "Tipe ruangan", ROOM_TYPES),
        qrCodeSlug: slugText(payload.qrCodeSlug, "Slug QR ruangan"),
      };
      if (action === "create") await db.insert(rooms).values(values);
      else {
        await db
          .update(rooms)
          .set(values)
          .where(eq(rooms.id, uuidField(payload.id, "ID ruangan")));
      }
      return;
    }

    // asset
    if (action === "delete") {
      const id = uuidField(payload.id, "ID aset");
      const used = await db
        .select({ id: tickets.id })
        .from(tickets)
        .where(eq(tickets.assetId, id))
        .limit(1);
      if (used[0]) {
        throw new StaffActionError(
          "Aset masih dirujuk tiket, jadi tidak bisa dihapus. Ubah statusnya menjadi NONAKTIF sebagai gantinya.",
        );
      }
      await db.delete(assets).where(eq(assets.id, id));
      return;
    }
    const values = {
      ...(booleanField(payload.isActive, "Status aktif") !== undefined
        ? { isActive: payload.isActive as boolean }
        : {}),
      roomId: uuidField(payload.roomId, "Ruangan"),
      assetCode: requiredText(payload.assetCode, "Kode aset", 50).toUpperCase(),
      name: requiredText(payload.name, "Nama aset", 120),
      assetType: enumField(payload.assetType, "Tipe aset", ASSET_TYPES),
      specs:
        typeof payload.specs === "string" && payload.specs.trim()
          ? payload.specs.trim().slice(0, 500)
          : null,
      qrCodeSlug: slugText(payload.qrCodeSlug, "Slug QR aset"),
      status: enumField(payload.status ?? "AKTIF", "Status aset", ASSET_STATUSES),
    };
    if (action === "create") await db.insert(assets).values(values);
    else {
      await db
        .update(assets)
        .set(values)
        .where(eq(assets.id, uuidField(payload.id, "ID aset")));
    }
  } catch (error) {
    if (error instanceof StaffActionError) throw error;
    const message = error instanceof Error ? error.message : "";
    if (/unique|duplicate/i.test(message)) {
      throw new StaffActionError(
        "Kode atau slug QR sudah dipakai data lain. Gunakan kode/slug yang berbeda.",
      );
    }
    if (/foreign key/i.test(message)) {
      throw new StaffActionError(
        "Relasi tidak valid: gedung/ruangan tujuan tidak ditemukan.",
      );
    }
    throw error;
  }
}

