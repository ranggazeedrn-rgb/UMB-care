import { ROUTES } from "@/config/navigation";

/**
 * Satu sumber kebenaran untuk URL stiker QR ruangan dan aset.
 * Slug QR berasal dari kolom qr_code_slug (contoh ruangan "LAB1",
 * aset PC "LAB1-PC14"), bukan kode aset bertanda hubung "LAB1-PC-14".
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
 * buildReportPath({ assetSlug: "LAB1-PC14" }) -> "/lapor?asset=LAB1-PC14"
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
  /** Label besar di stiker, contoh "LAB1-PC-14" atau "Lab Komputer 1". */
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
  room: { name: string; code: string; qrCodeSlug: string; buildingName?: string },
): QrLabelData {
  return {
    title: room.name,
    subtitle: room.buildingName
      ? `${room.code} · ${room.buildingName}`
      : room.code,
    url: buildReportUrl(origin, { roomSlug: room.qrCodeSlug }),
    slug: room.qrCodeSlug,
  };
}

export function assetQrLabel(
  origin: string,
  asset: { name: string; assetCode: string; qrCodeSlug: string; roomName?: string },
): QrLabelData {
  return {
    title: asset.assetCode,
    subtitle: asset.roomName ? `${asset.name} · ${asset.roomName}` : asset.name,
    url: buildReportUrl(origin, { assetSlug: asset.qrCodeSlug }),
    slug: asset.qrCodeSlug,
  };
}
