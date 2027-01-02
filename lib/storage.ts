import { randomUUID } from "node:crypto";
import {
  PHOTO_TYPES,
  validatePhotoBytes,
  type PhotoMimeType,
} from "@/lib/photo";

/**
 * Penyimpanan foto bukti ke Supabase Storage (salah satu opsi storage di
 * PRD). Modul ini hanya boleh diimpor kode server: ia membaca service role
 * key dari env dan tidak pernah mengeksposnya ke klien.
 *
 * Env yang dibutuhkan agar upload aktif:
 * - SUPABASE_URL              contoh https://<project-ref>.supabase.co
 * - SUPABASE_SERVICE_ROLE_KEY kunci service role (rahasia, server saja)
 * - SUPABASE_STORAGE_BUCKET   nama bucket, contoh umb-care-photos
 * Bucket harus PRIVAT dan tidak menerima upload anonim langsung.
 * Yang disimpan di database hanya path object internal; foto disajikan
 * ke browser lewat proxy server /api/tickets/[kode]/photo yang membaca
 * object memakai credential server (lihat lib/photo-proxy.ts).
 *
 * Bila env belum lengkap, upload gagal dengan StorageNotConfiguredError
 * secara jujur: file tidak disimpan ke filesystem lokal yang ephemeral.
 */

export interface StorageConfig {
  supabaseUrl: string;
  serviceRoleKey: string;
  bucket: string;
}

export class StorageNotConfiguredError extends Error {
  readonly missing: string[];

  constructor(missing: string[]) {
    super(
      "Penyimpanan foto belum dikonfigurasi di server, jadi foto belum bisa diunggah. Hapus foto untuk mengirim laporan tanpa foto, atau hubungi admin kampus.",
    );
    this.name = "StorageNotConfiguredError";
    this.missing = missing;
  }
}

export class PhotoValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PhotoValidationError";
  }
}

const REQUIRED_ENV = [
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_STORAGE_BUCKET",
] as const;

export function readStorageConfig(
  env: Record<string, string | undefined> = process.env,
): StorageConfig | null {
  const missing = REQUIRED_ENV.filter((name) => !env[name]?.trim());
  if (missing.length > 0) return null;

  const supabaseUrl = env.SUPABASE_URL!.trim().replace(/\/+$/, "");
  try {
    const parsed = new URL(supabaseUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  } catch {
    return null;
  }

  return {
    supabaseUrl,
    serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY!.trim(),
    bucket: env.SUPABASE_STORAGE_BUCKET!.trim(),
  };
}

export function isStorageConfigured(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return readStorageConfig(env) !== null;
}

export interface PhotoUpload {
  name: string;
  size: number;
  type: string;
  bytes: Uint8Array;
}

type FetchLike = (
  url: string,
  init: {
    method: string;
    headers: Record<string, string>;
    body: Uint8Array;
  },
) => Promise<{ ok: boolean; status: number }>;

/**
 * Nama objek dibuat server dari UUID dan ekstensi hasil sniffing.
 * Nama file kiriman pengguna tidak pernah dipakai, jadi path traversal
 * dan nama berbahaya tidak punya jalan masuk.
 */
export function buildPhotoObjectPath(
  type: PhotoMimeType,
  now: Date = new Date(),
  id: string = randomUUID(),
): string {
  const year = now.getUTCFullYear();
  return `tickets/${year}/${id}.${PHOTO_TYPES[type]}`;
}

export async function uploadReportPhoto(
  photo: PhotoUpload,
  options: {
    env?: Record<string, string | undefined>;
    fetchImpl?: FetchLike;
    now?: Date;
    id?: string;
  } = {},
): Promise<string> {
  const validationError = validatePhotoBytes(photo, photo.bytes);
  if (validationError) throw new PhotoValidationError(validationError);

  const env = options.env ?? process.env;
  const config = readStorageConfig(env);
  if (!config) {
    const missing = REQUIRED_ENV.filter((name) => !env[name]?.trim());
    throw new StorageNotConfiguredError(
      missing.length > 0 ? [...missing] : ["SUPABASE_URL"],
    );
  }

  const type = photo.type as PhotoMimeType;
  const objectPath = buildPhotoObjectPath(type, options.now, options.id);
  const fetchImpl = options.fetchImpl ?? (fetch as unknown as FetchLike);

  const response = await fetchImpl(
    `${config.supabaseUrl}/storage/v1/object/${encodeURIComponent(config.bucket)}/${objectPath}`,
    {
      method: "POST",
      headers: {
        apikey: config.serviceRoleKey,
        Authorization: `Bearer ${config.serviceRoleKey}`,
        "Content-Type": type,
        "x-upsert": "false",
        "cache-control": "31536000",
      },
      body: photo.bytes,
    },
  );

  if (!response.ok) {
    throw new Error(
      `Unggah foto gagal di penyimpanan (status ${response.status}). Coba lagi, atau kirim laporan tanpa foto.`,
    );
  }

  // Hanya path object internal yang disimpan di DB, bukan URL publik:
  // bucket privat tidak punya URL yang bisa diakses tanpa proxy server.
  return objectPath;
}

/**
 * Menghapus object foto (cleanup orphan bila pembuatan tiket gagal
 * setelah upload). Best-effort: kegagalan hanya dicatat pemanggil,
 * tidak pernah menggagalkan respons utama.
 */
export async function deleteReportPhoto(
  objectPath: string,
  options: {
    env?: Record<string, string | undefined>;
    fetchImpl?: FetchLike;
  } = {},
): Promise<boolean> {
  const env = options.env ?? process.env;
  const config = readStorageConfig(env);
  if (!config) return false;
  // Path harus bentuk internal yang dibuat server, bukan URL arbitrer.
  if (
    objectPath.includes("..") ||
    objectPath.startsWith("/") ||
    objectPath.includes("://")
  ) {
    return false;
  }
  const fetchImpl = options.fetchImpl ?? (fetch as unknown as FetchLike);
  try {
    const response = await fetchImpl(
      `${config.supabaseUrl}/storage/v1/object/${encodeURIComponent(config.bucket)}/${objectPath}`,
      {
        method: "DELETE",
        headers: {
          apikey: config.serviceRoleKey,
          Authorization: `Bearer ${config.serviceRoleKey}`,
        },
        body: new Uint8Array(),
      },
    );
    return response.ok;
  } catch {
    return false;
  }
}
