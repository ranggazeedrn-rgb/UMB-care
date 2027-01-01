/**
 * Proxy foto bukti in-app: browser hanya pernah melihat route internal
 * /api/tickets/[kode]/photo, tidak pernah domain Supabase Storage.
 *
 * Keamanan: URL tersimpan di DB hanya boleh di-fetch server bila lolos
 * allowlist ketat — origin persis SUPABASE_URL project ini dan path di
 * bawah bucket foto yang dikonfigurasi. URL arbitrer dari DB/query tidak
 * pernah di-fetch (anti-SSRF), redirect upstream ditolak, dan hanya
 * content-type gambar yang diteruskan.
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

/**
 * Memvalidasi URL foto tersimpan terhadap allowlist project ini.
 * Mengembalikan URL ternormalisasi bila aman di-fetch, null bila tidak.
 */
export function resolveAllowedPhotoUrl(
  storedUrl: string | null | undefined,
  env: Record<string, string | undefined> = process.env,
): string | null {
  if (!storedUrl) return null;
  const supabaseUrl = env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const bucket = env.SUPABASE_STORAGE_BUCKET?.trim();
  if (!supabaseUrl || !bucket) return null;

  let base: URL;
  let target: URL;
  try {
    base = new URL(supabaseUrl);
    target = new URL(storedUrl);
  } catch {
    return null;
  }

  // Origin harus persis project ini (skema + host + port), tanpa kredensial.
  if (target.origin !== base.origin) return null;
  if (target.username || target.password) return null;
  if (target.protocol !== "https:" && target.protocol !== "http:") return null;

  const prefix = `/storage/v1/object/public/${encodeURIComponent(bucket)}/`;
  if (!target.pathname.startsWith(prefix)) return null;

  const objectPath = target.pathname.slice(prefix.length);
  if (objectPath === "" || objectPath.includes("..")) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(objectPath);
  } catch {
    return null;
  }
  if (decoded.split("/").some((segment) => segment === ".." || segment === "")) {
    return null;
  }

  const extension = decoded.split(".").pop()?.toLowerCase() ?? "";
  if (!(extension in EXTENSION_CONTENT_TYPES)) return null;

  // Query/hash dari URL tersimpan tidak diteruskan.
  target.search = "";
  target.hash = "";
  return target.toString();
}

export function photoContentTypeForUrl(url: string): string | null {
  const extension = url.split("?")[0].split(".").pop()?.toLowerCase() ?? "";
  return EXTENSION_CONTENT_TYPES[extension] ?? null;
}

export interface PhotoFetchResult {
  status: number;
  body: ReadableStream<Uint8Array> | null;
  contentType: string | null;
}

type PhotoFetchImpl = (
  url: string,
  init: { method: string; redirect: "manual" },
) => Promise<{
  ok: boolean;
  status: number;
  headers: { get(name: string): string | null };
  body: ReadableStream<Uint8Array> | null;
}>;

/**
 * Mengambil foto dari storage setelah allowlist. Semua kegagalan —
 * URL tidak diizinkan, upstream error/redirect, content-type bukan
 * gambar — menjadi 404 generik agar tidak membocorkan detail storage.
 */
export async function fetchTicketPhoto(options: {
  storedUrl: string | null | undefined;
  env?: Record<string, string | undefined>;
  fetchImpl?: PhotoFetchImpl;
}): Promise<PhotoFetchResult> {
  const notFound: PhotoFetchResult = { status: 404, body: null, contentType: null };
  const allowedUrl = resolveAllowedPhotoUrl(options.storedUrl, options.env);
  if (!allowedUrl) return notFound;

  const fetchImpl =
    options.fetchImpl ?? (fetch as unknown as PhotoFetchImpl);
  let upstream: Awaited<ReturnType<PhotoFetchImpl>>;
  try {
    upstream = await fetchImpl(allowedUrl, { method: "GET", redirect: "manual" });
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
    : photoContentTypeForUrl(allowedUrl);
  if (!contentType || !ALLOWED_PHOTO_CONTENT_TYPES.has(contentType)) {
    return notFound;
  }

  return { status: 200, body: upstream.body, contentType };
}
