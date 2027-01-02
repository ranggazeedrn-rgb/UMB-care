import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import {
  normalizeReportInput,
  validateReportInput,
  hasReportErrors,
  type ReportErrors,
  type ReportInput,
  type ReportPrefill,
} from "@/lib/report";
import { parseTicketCode } from "@/lib/ticket-code";
import { evaluateTriage } from "@/lib/triage";
import type {
  AssetType,
  RoomType,
  TicketPriority,
  TicketStatus,
} from "@/types/domain";
import type * as schema from "./schema";
import {
  assets,
  buildings,
  categories,
  divisions,
  rooms,
  ticketLogs,
  tickets,
} from "./schema";
import { insertTicketWithGeneratedCode } from "./tickets";

export type AnyDb = PgDatabase<PgQueryResultHKT, typeof schema>;

export class ReportValidationError extends Error {
  readonly errors: ReportErrors;

  constructor(errors: ReportErrors) {
    super("Data laporan belum valid.");
    this.name = "ReportValidationError";
    this.errors = errors;
  }
}

/* ------------------------------------------------------------------ */
/* Master data untuk form /lapor                                       */
/* ------------------------------------------------------------------ */

export interface ReportFormData {
  buildings: { id: string; code: string; name: string }[];
  rooms: {
    id: string;
    buildingId: string;
    code: string;
    name: string;
    floor: number;
    roomType: RoomType;
    qrCodeSlug: string;
  }[];
  assets: {
    id: string;
    roomId: string;
    assetCode: string;
    name: string;
    assetType: AssetType;
    qrCodeSlug: string;
    status: string;
  }[];
  categories: {
    id: string;
    name: string;
    divisionId: string;
    divisionName: string;
    defaultPriority: TicketPriority;
  }[];
}

export async function getReportFormData(db: AnyDb): Promise<ReportFormData> {
  const [buildingRows, roomRows, assetRows, categoryRows] = await Promise.all([
    db
      .select({ id: buildings.id, code: buildings.code, name: buildings.name })
      .from(buildings)
      .orderBy(asc(buildings.code)),
    // Hanya master aktif denah resmi; ruangan lama generik yang
    // dinonaktifkan seed tidak ditawarkan lagi (QR lama jatuh manual).
    db
      .select({
        id: rooms.id,
        buildingId: rooms.buildingId,
        code: rooms.code,
        name: rooms.name,
        floor: rooms.floor,
        roomType: rooms.roomType,
        qrCodeSlug: rooms.qrCodeSlug,
      })
      .from(rooms)
      .where(eq(rooms.isActive, true))
      .orderBy(asc(rooms.floor), asc(rooms.code)),
    db
      .select({
        id: assets.id,
        roomId: assets.roomId,
        assetCode: assets.assetCode,
        name: assets.name,
        assetType: assets.assetType,
        qrCodeSlug: assets.qrCodeSlug,
        status: assets.status,
      })
      .from(assets)
      .innerJoin(rooms, eq(assets.roomId, rooms.id))
      .where(
        and(
          eq(assets.isActive, true),
          eq(rooms.isActive, true),
          // Aset nonaktif tidak ditawarkan untuk dilaporkan.
          ne(assets.status, "NONAKTIF"),
        ),
      )
      .orderBy(asc(assets.assetCode)),
    db
      .select({
        id: categories.id,
        name: categories.name,
        divisionId: categories.divisionId,
        divisionName: divisions.name,
        defaultPriority: categories.defaultPriority,
      })
      .from(categories)
      .innerJoin(divisions, eq(categories.divisionId, divisions.id))
      .orderBy(asc(divisions.name), asc(categories.name)),
  ]);

  return {
    buildings: buildingRows,
    rooms: roomRows,
    assets: assetRows,
    categories: categoryRows,
  };
}

/* ------------------------------------------------------------------ */
/* Resolusi prefill QR                                                 */
/* ------------------------------------------------------------------ */

export interface ResolvedPrefill {
  buildingId: string | null;
  roomId: string | null;
  assetId: string | null;
  /** Pemberitahuan untuk pelapor bila kode QR tidak dikenali/bertentangan. */
  notice: string | null;
}

/**
 * Mencocokkan parameter QR ke master data aktif. Nilai parameter boleh
 * slug QR atau kode (pada denah resmi keduanya sama, mis. LAB-208 dan
 * LAB208-PC-14), tidak peka huruf. Slug/kode lama (LAB1-PC14, LAB-KOM-1)
 * tetap dicoba dicocokkan, tetapi master lama sudah nonaktif dan tidak
 * ada di data form, jadi QR lama jatuh ke pilihan manual + pemberitahuan.
 * Aset menang atas ruangan bila keduanya ada dan tidak cocok, karena
 * stiker aset lebih spesifik daripada stiker ruangan.
 */
export function resolvePrefill(
  data: ReportFormData,
  prefill: ReportPrefill,
): ResolvedPrefill {
  const notices: string[] = [];
  let asset: ReportFormData["assets"][number] | undefined;
  let room: ReportFormData["rooms"][number] | undefined;

  if (prefill.asset) {
    asset = data.assets.find(
      (row) =>
        row.qrCodeSlug.toUpperCase() === prefill.asset ||
        row.assetCode.toUpperCase() === prefill.asset,
    );
    if (!asset) {
      notices.push(
        `Kode aset ${prefill.asset} dari QR tidak dikenali. Pilih lokasi secara manual di bawah.`,
      );
    }
  }

  if (prefill.room) {
    room = data.rooms.find(
      (row) =>
        row.qrCodeSlug.toUpperCase() === prefill.room ||
        row.code.toUpperCase() === prefill.room,
    );
    if (!room) {
      notices.push(
        `Kode ruangan ${prefill.room} dari QR tidak dikenali. Pilih lokasi secara manual di bawah.`,
      );
    }
  }

  if (asset) {
    const assetRoom = data.rooms.find((row) => row.id === asset!.roomId);
    if (room && assetRoom && room.id !== assetRoom.id) {
      notices.push(
        "Parameter ruangan dan aset pada tautan QR tidak cocok. Lokasi mengikuti aset yang dipindai.",
      );
    }
    room = assetRoom;
  }

  return {
    buildingId: room?.buildingId ?? null,
    roomId: room?.id ?? null,
    assetId: asset?.id ?? null,
    notice: notices.length > 0 ? notices.join(" ") : null,
  };
}

/* ------------------------------------------------------------------ */
/* Pembuatan tiket                                                     */
/* ------------------------------------------------------------------ */

export interface CreatedReport {
  ticketCode: string;
  divisionName: string;
  priority: TicketPriority;
  status: TicketStatus;
}

/**
 * Membuat tiket dari input form yang sudah divalidasi bentuknya.
 * Invarian ditegakkan di server dari master data, bukan dari klien:
 * divisi dan prioritas diturunkan dari kategori, ruangan harus milik
 * gedung terpilih, aset harus milik ruangan terpilih dan tidak nonaktif.
 * Kategori tidak punya kolom aktif di skema PRD, jadi kategori yang ada
 * di master data dianggap aktif.
 */
export interface ActiveDuplicate {
  ticketCode: string;
  status: TicketStatus;
  affectedCount: number;
}

/** Status tiket yang masih aktif untuk duplikat dan "+1 terdampak". */
export const ACTIVE_TICKET_STATUSES = [
  "MENUNGGU",
  "DIPROSES",
  "MENUNGGU_SPAREPART",
] as const;

/**
 * Mencari tiket aktif pada aset yang sama (atau ruangan yang sama bila
 * tanpa aset) agar laporan kembar tidak menumpuk. Hanya peringatan:
 * pelapor tetap boleh melanjutkan secara eksplisit.
 */
export async function findActiveDuplicate(
  db: AnyDb,
  roomId: string,
  assetId: string | null,
): Promise<ActiveDuplicate | null> {
  const location = assetId
    ? eq(tickets.assetId, assetId)
    : and(eq(tickets.roomId, roomId), sql`${tickets.assetId} IS NULL`);
  const rows = await db
    .select({
      // Judul/deskripsi/PII sengaja tidak ikut: endpoint duplikat tanpa
      // autentikasi hanya mengembalikan kode, status, dan jumlah terdampak.
      ticketCode: tickets.ticketCode,
      status: tickets.status,
      affectedCount: tickets.affectedCount,
    })
    .from(tickets)
    .where(
      and(location, inArray(tickets.status, [...ACTIVE_TICKET_STATUSES])),
    )
    .orderBy(desc(tickets.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

export interface ValidatedReportReferences {
  category: {
    id: string;
    divisionId: string;
    divisionName: string;
    defaultPriority: TicketPriority;
  };
}

/**
 * Memvalidasi referensi database (kategori, ruangan, aset beserta
 * relasinya) tanpa membuat tiket. Dipanggil route /lapor SEBELUM foto
 * diunggah agar kegagalan validasi tidak meninggalkan file orphan di
 * storage; createReport memanggilnya lagi sebagai penegakan akhir.
 */
export async function validateReportReferences(
  db: AnyDb,
  rawInput: ReportInput,
): Promise<ValidatedReportReferences> {
  const input = normalizeReportInput(rawInput);
  const errors = validateReportInput(input);
  if (hasReportErrors(errors)) throw new ReportValidationError(errors);

  const [categoryRows, roomRows] = await Promise.all([
    db
      .select({
        id: categories.id,
        divisionId: categories.divisionId,
        divisionName: divisions.name,
        defaultPriority: categories.defaultPriority,
      })
      .from(categories)
      .innerJoin(divisions, eq(categories.divisionId, divisions.id))
      .where(eq(categories.id, input.categoryId))
      .limit(1),
    db
      .select({ id: rooms.id, buildingId: rooms.buildingId, isActive: rooms.isActive })
      .from(rooms)
      .where(eq(rooms.id, input.roomId))
      .limit(1),
  ]);

  const category = categoryRows[0];
  if (!category) {
    throw new ReportValidationError({
      categoryId: "Kategori yang dipilih tidak ditemukan. Muat ulang halaman lalu pilih lagi.",
    });
  }

  const room = roomRows[0];
  if (!room) {
    throw new ReportValidationError({
      roomId: "Ruangan yang dipilih tidak ditemukan. Muat ulang halaman lalu pilih lagi.",
    });
  }
  if (!room.isActive) {
    throw new ReportValidationError({
      roomId: "Ruangan tersebut sudah tidak aktif. Pilih ruangan pada denah saat ini.",
    });
  }
  if (room.buildingId !== input.buildingId) {
    throw new ReportValidationError({
      roomId: "Ruangan tersebut tidak berada di gedung yang dipilih. Pilih ulang lokasi laporan.",
    });
  }

  if (input.assetId) {
    const assetRows = await db
      .select({
        id: assets.id,
        roomId: assets.roomId,
        status: assets.status,
        isActive: assets.isActive,
      })
      .from(assets)
      .where(eq(assets.id, input.assetId))
      .limit(1);
    const asset = assetRows[0];
    if (!asset) {
      throw new ReportValidationError({
        assetId: "Aset yang dipilih tidak ditemukan. Muat ulang halaman lalu pilih lagi.",
      });
    }
    if (asset.roomId !== input.roomId) {
      throw new ReportValidationError({
        assetId: "Aset tersebut tidak berada di ruangan yang dipilih. Pilih ulang aset atau kosongkan.",
      });
    }
    if (!asset.isActive || asset.status === "NONAKTIF") {
      throw new ReportValidationError({
        assetId: "Aset tersebut sudah nonaktif dan tidak bisa dilaporkan.",
      });
    }
  }

  return { category };
}

export async function createReport(
  db: AnyDb,
  rawInput: ReportInput,
  photoUrl: string | null,
): Promise<CreatedReport> {
  const input = normalizeReportInput(rawInput);
  const { category } = await validateReportReferences(db, input);

  const ticket = await insertTicketWithGeneratedCode(
    db,
    {
      reporterId: null,
      reporterName: input.reporterName,
      reporterContact: input.reporterContact,
      categoryId: category.id,
      // Auto-routing: divisi dari kategori, bukan dari kiriman klien.
      divisionId: category.divisionId,
      roomId: input.roomId,
      assetId: input.assetId,
      title: input.title,
      description: input.description,
      photoUrl,
      priority: category.defaultPriority,
      status: "MENUNGGU",
      // Triage anti-iseng: label + alasan + saran saja, tidak pernah
      // mengubah status/prioritas tiket secara otomatis.
      ...(() => {
        const triage = evaluateTriage({
          title: input.title,
          description: input.description,
          hasPhoto: photoUrl !== null,
        });
        return {
          triageStatus: triage.status,
          triageReason: triage.reason,
          triageSuggestedPriority: triage.suggestedPriority,
          triageCheckedAt: new Date(),
        };
      })(),
    },
    {
      initialLog: {
        // Nama aktor generik agar nama pelapor tidak bocor ke timeline publik.
        actorName: "Pelapor",
        note: "Laporan dibuat dan masuk antrean divisi.",
      },
    },
  );

  return {
    ticketCode: ticket.ticketCode,
    divisionName: category.divisionName,
    priority: ticket.priority,
    status: ticket.status,
  };
}

/* ------------------------------------------------------------------ */
/* Cek tiket publik                                                    */
/* ------------------------------------------------------------------ */

export interface PublicTicketLog {
  actorName: string;
  previousStatus: TicketStatus | null;
  newStatus: TicketStatus;
  note: string | null;
  createdAt: string;
}

/**
 * Bentuk tiket yang aman ditampilkan tanpa login. Nama dan kontak
 * pelapor sengaja tidak ikut: kode tiket adalah satu-satunya kunci,
 * jadi siapa pun yang memegang kode tidak boleh mendapat data pribadi.
 */
export interface PublicTicket {
  ticketCode: string;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  affectedCount: number;
  categoryName: string;
  divisionName: string;
  buildingName: string;
  roomName: string;
  roomCode: string;
  assetCode: string | null;
  assetName: string | null;
  /** Keberadaan foto saja; URL storage tidak pernah dikirim ke klien.
      Foto disajikan lewat proxy /api/tickets/[kode]/photo. */
  hasReportPhoto: boolean;
  resolutionNote: string | null;
  hasResolutionPhoto: boolean;
  rating: number | null;
  feedback: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  logs: PublicTicketLog[];
}

export async function getPublicTicket(
  db: AnyDb,
  rawCode: string,
): Promise<PublicTicket | null> {
  const parsed = parseTicketCode(rawCode);
  if (!parsed) return null;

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
      divisionName: divisions.name,
      buildingName: buildings.name,
      roomName: rooms.name,
      roomCode: rooms.code,
      assetCode: assets.assetCode,
      assetName: assets.name,
      photoUrl: tickets.photoUrl,
      resolutionNote: tickets.resolutionNote,
      resolutionPhotoUrl: tickets.resolutionPhotoUrl,
      rating: tickets.rating,
      feedback: tickets.feedback,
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
    .where(eq(tickets.ticketCode, parsed.code))
    .limit(1);

  const ticket = rows[0];
  if (!ticket) return null;

  const logRows = await db
    .select({
      actorName: ticketLogs.actorName,
      previousStatus: ticketLogs.previousStatus,
      newStatus: ticketLogs.newStatus,
      note: ticketLogs.note,
      createdAt: ticketLogs.createdAt,
    })
    .from(ticketLogs)
    .where(eq(ticketLogs.ticketId, ticket.id))
    .orderBy(asc(ticketLogs.createdAt), asc(ticketLogs.id));

  const {
    id: _ticketId,
    photoUrl,
    resolutionPhotoUrl,
    ...publicFields
  } = ticket;
  void _ticketId;
  return {
    ...publicFields,
    hasReportPhoto: photoUrl !== null,
    hasResolutionPhoto: resolutionPhotoUrl !== null,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
    resolvedAt: ticket.resolvedAt?.toISOString() ?? null,
    logs: logRows.map((log) => ({
      ...log,
      createdAt: log.createdAt.toISOString(),
    })),
  };
}

export { canSubmitFeedback } from "@/lib/ticket-view";

export type FeedbackResult =
  | { ok: true }
  | { ok: false; reason: "invalid-code" | "not-found" | "not-resolved" | "already-rated" | "invalid-rating" };

export async function submitTicketFeedback(
  db: AnyDb,
  rawCode: string,
  rating: number,
  feedback: string | null,
): Promise<FeedbackResult> {
  const parsed = parseTicketCode(rawCode);
  if (!parsed) return { ok: false, reason: "invalid-code" };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, reason: "invalid-rating" };
  }

  const trimmedFeedback = feedback?.trim() ? feedback.trim().slice(0, 1000) : null;

  // Update bersyarat satu pernyataan: hanya tiket SELESAI yang belum
  // dinilai yang berubah, jadi dua kiriman bersamaan tidak saling timpa.
  const updated = await db
    .update(tickets)
    .set({ rating, feedback: trimmedFeedback })
    .where(
      sql`${tickets.ticketCode} = ${parsed.code} AND ${tickets.status} = 'SELESAI' AND ${tickets.rating} IS NULL`,
    )
    .returning({ id: tickets.id });

  if (updated.length > 0) return { ok: true };

  const rows = await db
    .select({ status: tickets.status, rating: tickets.rating })
    .from(tickets)
    .where(eq(tickets.ticketCode, parsed.code))
    .limit(1);
  const existing = rows[0];
  if (!existing) return { ok: false, reason: "not-found" };
  if (existing.status !== "SELESAI") return { ok: false, reason: "not-resolved" };
  return { ok: false, reason: "already-rated" };
}

/* ------------------------------------------------------------------ */
/* "+1 saya juga mengalami ini" (affected_count)                       */
/* ------------------------------------------------------------------ */

export interface AffectedTicketState {
  ticketCode: string;
  status: TicketStatus;
  affectedCount: number;
}

/** Keadaan terdampak satu tiket tanpa mengubahnya; null bila tidak ada. */
export async function getAffectedTicketState(
  db: AnyDb,
  rawCode: string,
): Promise<AffectedTicketState | null> {
  const parsed = parseTicketCode(rawCode);
  if (!parsed) return null;
  const rows = await db
    .select({
      ticketCode: tickets.ticketCode,
      status: tickets.status,
      affectedCount: tickets.affectedCount,
    })
    .from(tickets)
    .where(eq(tickets.ticketCode, parsed.code))
    .limit(1);
  return rows[0] ?? null;
}

export type IncrementAffectedResult =
  | { ok: true; ticketCode: string; affectedCount: number }
  | { ok: false; reason: "not-found" }
  | {
      ok: false;
      reason: "not-active";
      ticketCode: string;
      status: TicketStatus;
      affectedCount: number;
    };

/**
 * Menaikkan affected_count tiket aktif secara atomik dalam satu UPDATE
 * bersyarat, jadi klik bersamaan tidak saling menimpa. Sengaja TIDAK
 * menulis ticket_logs: "+1" bisa datang dari banyak orang dan timeline
 * publik tidak boleh tenggelam oleh spam entri yang sama; angka
 * terdampaknya sendiri yang menjadi sinyal untuk petugas.
 */
export async function incrementAffectedCount(
  db: AnyDb,
  rawCode: string,
): Promise<IncrementAffectedResult> {
  const parsed = parseTicketCode(rawCode);
  if (!parsed) return { ok: false, reason: "not-found" };

  const updated = await db
    .update(tickets)
    .set({ affectedCount: sql`${tickets.affectedCount} + 1` })
    .where(
      and(
        eq(tickets.ticketCode, parsed.code),
        inArray(tickets.status, [...ACTIVE_TICKET_STATUSES]),
      ),
    )
    .returning({
      ticketCode: tickets.ticketCode,
      affectedCount: tickets.affectedCount,
    });
  const row = updated[0];
  if (row) return { ok: true, ticketCode: row.ticketCode, affectedCount: row.affectedCount };

  const existing = await getAffectedTicketState(db, parsed.code);
  if (!existing) return { ok: false, reason: "not-found" };
  return {
    ok: false,
    reason: "not-active",
    ticketCode: existing.ticketCode,
    status: existing.status,
    affectedCount: existing.affectedCount,
  };
}

/* ------------------------------------------------------------------ */
/* Master data untuk label QR                                          */
/* ------------------------------------------------------------------ */

export interface QrMasterData {
  rooms: {
    id: string;
    code: string;
    name: string;
    floor: number;
    qrCodeSlug: string;
    buildingName: string;
  }[];
  assets: {
    id: string;
    assetCode: string;
    name: string;
    qrCodeSlug: string;
    roomName: string;
    roomCode: string;
    roomFloor: number;
  }[];
}

export async function getQrMasterData(db: AnyDb): Promise<QrMasterData> {
  const [roomRows, assetRows] = await Promise.all([
    db
      .select({
        id: rooms.id,
        code: rooms.code,
        name: rooms.name,
        floor: rooms.floor,
        qrCodeSlug: rooms.qrCodeSlug,
        buildingName: buildings.name,
      })
      .from(rooms)
      .innerJoin(buildings, eq(rooms.buildingId, buildings.id))
      // Label QR hanya untuk master aktif denah resmi.
      .where(eq(rooms.isActive, true))
      .orderBy(asc(rooms.floor), asc(rooms.code)),
    db
      .select({
        id: assets.id,
        assetCode: assets.assetCode,
        name: assets.name,
        qrCodeSlug: assets.qrCodeSlug,
        roomName: rooms.name,
        roomCode: rooms.code,
        roomFloor: rooms.floor,
      })
      .from(assets)
      .innerJoin(rooms, eq(assets.roomId, rooms.id))
      .where(and(eq(assets.isActive, true), eq(rooms.isActive, true)))
      .orderBy(asc(assets.assetCode)),
  ]);
  return { rooms: roomRows, assets: assetRows };
}

/**
 * URL foto tersimpan untuk proxy internal saja (server). Jangan pernah
 * mengembalikan nilai ini ke klien; browser memakai route proxy.
 */
export async function getTicketPhotoUrls(
  db: AnyDb,
  ticketCode: string,
): Promise<{ photoUrl: string | null; resolutionPhotoUrl: string | null } | null> {
  const rows = await db
    .select({
      photoUrl: tickets.photoUrl,
      resolutionPhotoUrl: tickets.resolutionPhotoUrl,
    })
    .from(tickets)
    .where(eq(tickets.ticketCode, ticketCode))
    .limit(1);
  return rows[0] ?? null;
}
