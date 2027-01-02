/**
 * Proxy foto bukti in-app: browser hanya pernah melihat route internal
 * /api/tickets/[kode]/photo, tidak pernah domain Supabase Storage.
 *
 * Bucket foto bersifat PRIVAT. Nilai tersimpan di DB adalah path object
 * internal (upload baru) atau URL publik lama (data sebelum bucket
 * privat); keduanya dinormalkan menjadi path object di bucket yang
 * dikonfigurasi, lalu server mengambil object lewat endpoint storage
 * terautentikasi memakai credential server. Path/URL arbitrer dari
 * DB/query tidak pernah di-fetch (anti-SSRF), redirect upstream ditolak,
 * dan hanya content-type gambar yang diteruskan. Cara ini bekerja baik
 * saat bucket masih publik maupun sesudah diubah menjadi privat.
 */

export type PhotoKind = "report" | "resolution";

export const PHOTO_KIND_LABELS: Record<PhotoKind, string> = {
  report: "Foto bukti pelapor",
  resolution: "Foto bukti selesai",
};

export function parsePhotoKind(raw: string | null): PhotoKind | null {
  if (raw === null || raw === "report") return "report";
  if (raw === "resolution") return "resolution";
  return null;
}

/** Path internal yang dipakai thumbnail & lightbox di semua halaman. */
export function ticketPhotoPath(ticketCode: string, kind: PhotoKind): string {
  return `/api/tickets/${encodeURIComponent(ticketCode)}/photo?type=${kind}`;
}

const EXTENSION_CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export const ALLOWED_PHOTO_CONTENT_TYPES = new Set(
  Object.values(EXTENSION_CONTENT_TYPES),
);

function isSafeObjectPath(objectPath: string): boolean {
  if (objectPath === "" || objectPath.startsWith("/")) return false;
  let decoded: string;
  try {
    decoded = decodeURIComponent(objectPath);
  } catch {
    return false;
  }
  if (decoded.includes("\\") || decoded.includes("://")) return false;
  const segments = decoded.split("/");
  if (segments.some((segment) => segment === ".." || segment === "")) {
    return false;
  }
  const extension = decoded.split(".").pop()?.toLowerCase() ?? "";
  return extension in EXTENSION_CONTENT_TYPES;
}

/**
 * Menormalkan nilai foto tersimpan menjadi path object di bucket foto
 * project ini. Menerima path internal polos (format baru) dan URL
 * storage lama project ini (publik maupun terautentikasi) di bucket
 * yang sama; selain itu null.
 */
export function resolvePhotoObjectPath(
  stored: string | null | undefined,
  env: Record<string, string | undefined> = process.env,
): string | null {
  if (!stored) return null;
  const supabaseUrl = env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const bucket = env.SUPABASE_STORAGE_BUCKET?.trim();
  if (!supabaseUrl || !bucket) return null;

  const value = stored.trim();
  if (!value.includes("://")) {
    // Path internal polos, mis. tickets/2027/<uuid>.jpg
    return isSafeObjectPath(value) ? value : null;
  }

  let base: URL;
  let target: URL;
  try {
    base = new URL(supabaseUrl);
    target = new URL(value);
  } catch {
    return null;
  }
  // Origin harus persis project ini (skema + host + port), tanpa kredensial.
  if (target.origin !== base.origin) return null;
  if (target.username || target.password) return null;
  if (target.protocol !== "https:" && target.protocol !== "http:") return null;

  const bucketSegment = encodeURIComponent(bucket);
  const prefixes = [
    `/storage/v1/object/public/${bucketSegment}/`,
    `/storage/v1/object/${bucketSegment}/`,
  ];
  const prefix = prefixes.find((candidate) =>
    target.pathname.startsWith(candidate),
  );
  if (!prefix) return null;

  const objectPath = target.pathname.slice(prefix.length);
  return isSafeObjectPath(objectPath) ? objectPath : null;
}

export function photoContentTypeForPath(objectPath: string): string | null {
  const extension =
    objectPath.split("?")[0].split(".").pop()?.toLowerCase() ?? "";
  return EXTENSION_CONTENT_TYPES[extension] ?? null;
}

export interface PhotoFetchResult {
  status: number;
  body: ReadableStream<Uint8Array> | null;
  contentType: string | null;
}

type PhotoFetchImpl = (
  url: string,
  init: {
    method: string;
    redirect: "manual";
    headers?: Record<string, string>;
  },
) => Promise<{
  ok: boolean;
  status: number;
  headers: { get(name: string): string | null };
  body: ReadableStream<Uint8Array> | null;
}>;

/**
 * Mengambil foto dari bucket privat memakai credential server setelah
 * allowlist path. Semua kegagalan — nilai tidak diizinkan, upstream
 * error/redirect, content-type bukan gambar — menjadi 404 generik agar
 * tidak membocorkan detail storage.
 */
export async function fetchTicketPhoto(options: {
  storedUrl: string | null | undefined;
  env?: Record<string, string | undefined>;
  fetchImpl?: PhotoFetchImpl;
}): Promise<PhotoFetchResult> {
  const notFound: PhotoFetchResult = { status: 404, body: null, contentType: null };
  const env = options.env ?? process.env;
  const objectPath = resolvePhotoObjectPath(options.storedUrl, env);
  if (!objectPath) return notFound;

  const supabaseUrl = env.SUPABASE_URL!.trim().replace(/\/+$/, "");
  const bucket = env.SUPABASE_STORAGE_BUCKET!.trim();
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  // Endpoint terautentikasi bekerja untuk bucket privat maupun publik.
  // Tanpa credential server, jatuh ke endpoint publik (hanya berhasil
  // bila bucket masih publik) agar konfigurasi lama tidak langsung rusak.
  const upstreamUrl = serviceRoleKey
    ? `${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${objectPath}`
    : `${supabaseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${objectPath}`;
  const headers = serviceRoleKey
    ? {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      }
    : undefined;

  const fetchImpl =
    options.fetchImpl ?? (fetch as unknown as PhotoFetchImpl);
  let upstream: Awaited<ReturnType<PhotoFetchImpl>>;
  try {
    upstream = await fetchImpl(upstreamUrl, {
      method: "GET",
      redirect: "manual",
      headers,
    });
  } catch {
    return notFound;
  }
  if (!upstream.ok || !upstream.body) return notFound;

  const upstreamType = (upstream.headers.get("content-type") ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  const contentType = ALLOWED_PHOTO_CONTENT_TYPES.has(upstreamType)
    ? upstreamType
    : photoContentTypeForPath(objectPath);
  if (!contentType || !ALLOWED_PHOTO_CONTENT_TYPES.has(contentType)) {
    return notFound;
  }

  return { status: 200, body: upstream.body, contentType };
}
