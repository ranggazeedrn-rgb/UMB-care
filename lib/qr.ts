import { ROUTES } from "@/config/navigation";

/**
 * Satu sumber kebenaran untuk URL stiker QR ruangan dan aset.
 * Slug QR berasal dari kolom qr_code_slug; pada denah resmi slug sama
 * dengan kode (ruangan "LAB-208", aset PC "LAB208-PC-14"), sehingga
 * stiker mengarah ke /lapor?room=LAB-208 atau /lapor?asset=LAB208-PC-14.
 */

export interface ReportUrlTarget {
  roomSlug?: string | null;
  assetSlug?: string | null;
}

const SLUG_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{0,99}$/;

export function isQrSlug(value: string): boolean {
  return SLUG_PATTERN.test(value.trim());
}

function cleanSlug(value: string | null | undefined): string | null {
  if (!value) return null;
  const cleaned = value.trim().toUpperCase();
  return isQrSlug(cleaned) ? cleaned : null;
}

/**
 * Membangun path laporan dari slug QR, contoh:
 * buildReportPath({ assetSlug: "LAB208-PC-14" }) -> "/lapor?asset=LAB208-PC-14"
 * Slug tidak valid dibuang, bukan diteruskan ke URL.
 */
export function buildReportPath(target: ReportUrlTarget): string {
  const params = new URLSearchParams();
  const room = cleanSlug(target.roomSlug);
  const asset = cleanSlug(target.assetSlug);
  if (room) params.set("room", room);
  if (asset) params.set("asset", asset);
  const query = params.toString();
  return query ? `${ROUTES.report}?${query}` : ROUTES.report;
}

/**
 * Membangun URL absolut untuk dicetak sebagai QR Code. Origin wajib
 * http/https agar stiker tidak mengarah ke skema berbahaya.
 */
export function buildReportUrl(origin: string, target: ReportUrlTarget): string {
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    throw new RangeError("Origin URL QR tidak valid.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new RangeError("Origin URL QR harus http atau https.");
  }
  return `${parsed.origin}${buildReportPath(target)}`;
}

export interface QrLabelData {
  /** Jenis label untuk filter /qr. */
  kind: "room" | "asset";
  /** Lantai ruangan/aset untuk filter, bila diketahui. */
  floor: number | null;
  /** Kode ruangan induk untuk filter ruangan. */
  roomCode: string;
  /** Nama ruangan induk untuk label filter. */
  roomName: string;
  /** Label besar di stiker, contoh "LAB208-PC-14" atau "Lab Komputer 208". */
  title: string;
  /** Baris pendukung, contoh nama ruangan dan gedung. */
  subtitle: string;
  /** URL absolut yang dikodekan ke QR. */
  url: string;
  /** Slug yang tercetak agar bisa diketik manual bila QR rusak. */
  slug: string;
}

export function roomQrLabel(
  origin: string,
  room: {
    name: string;
    code: string;
    qrCodeSlug: string;
    buildingName?: string;
    floor?: number;
  },
): QrLabelData {
  const parts = [room.code];
  if (room.floor !== undefined) parts.push(`Lantai ${room.floor}`);
  if (room.buildingName) parts.push(room.buildingName);
  return {
    kind: "room",
    floor: room.floor ?? null,
    roomCode: room.code,
    roomName: room.name,
    title: room.name,
    subtitle: parts.join(" · "),
    url: buildReportUrl(origin, { roomSlug: room.qrCodeSlug }),
    slug: room.qrCodeSlug,
  };
}

export function assetQrLabel(
  origin: string,
  asset: {
    name: string;
    assetCode: string;
    qrCodeSlug: string;
    roomName?: string;
    roomCode?: string;
    roomFloor?: number;
  },
): QrLabelData {
  const parts = [asset.name];
  if (asset.roomName) parts.push(asset.roomName);
  if (asset.roomFloor !== undefined) parts.push(`Lantai ${asset.roomFloor}`);
  return {
    kind: "asset",
    floor: asset.roomFloor ?? null,
    roomCode: asset.roomCode ?? "",
    roomName: asset.roomName ?? "",
    title: asset.assetCode,
    subtitle: parts.join(" · "),
    url: buildReportUrl(origin, { assetSlug: asset.qrCodeSlug }),
    slug: asset.qrCodeSlug,
  };
}

export interface QrLabelFilter {
  /** null = semua lantai. */
  floor: number | null;
  /** Kode ruangan, "" = semua ruangan. */
  roomCode: string;
  /** Pencarian bebas kode/nama, tidak peka huruf. */
  query: string;
}

/** Menyaring label QR untuk tampilan/cetak; tidak mengubah data master. */
export function filterQrLabels(
  labels: readonly QrLabelData[],
  filter: QrLabelFilter,
): QrLabelData[] {
  const query = filter.query.trim().toLowerCase();
  return labels.filter((label) => {
    if (filter.floor !== null && label.floor !== filter.floor) return false;
    if (filter.roomCode && label.roomCode !== filter.roomCode) return false;
    if (!query) return true;
    const haystack =
      `${label.title} ${label.subtitle} ${label.slug} ${label.roomName} ${label.roomCode}`.toLowerCase();
    return haystack.includes(query);
  });
}

/**
 * Keadaan muat halaman label QR (temuan audit L3). "Gagal memuat DB"
 * (`error`) harus dibedakan dari "belum ada data" (`empty`) dan dari
 * mode contoh saat database memang belum terhubung (`example`): pada
 * `error` label contoh tidak ditampilkan dan cetak dinonaktifkan agar
 * petugas tidak salah mencetak QR contoh.
 */
export type QrLoadState = "ready" | "empty" | "example" | "error";

export function qrLoadState(input: {
  databaseConfigured: boolean;
  loadFailed: boolean;
  roomCount: number;
  assetCount: number;
}): QrLoadState {
  if (!input.databaseConfigured) return "example";
  if (input.loadFailed) return "error";
  return input.roomCount === 0 && input.assetCount === 0 ? "empty" : "ready";
}

/** Cetak hanya boleh jalan untuk label asli yang berhasil dimuat. */
export function qrPrintEnabled(state: QrLoadState): boolean {
  return state === "ready";
}
