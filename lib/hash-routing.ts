import type { HashId, HashScope } from "@/config/navigation";
import { HASH_SECTIONS } from "@/config/navigation";

/**
 * Membersihkan hash mentah dari URL: buang tanda '#', decode percent-encoding
 * bila valid, dan samakan ke huruf kecil. Encoding rusak (mis. "%E0%A4%A")
 * menghasilkan string kosong agar pemanggil jatuh ke fallback.
 */
export function normalizeHash(raw: string): string {
  const withoutMarker = raw.trim().replace(/^#/, "");
  if (withoutMarker === "") return "";

  let decoded: string;
  try {
    decoded = decodeURIComponent(withoutMarker);
  } catch {
    return "";
  }

  // Pangkas slash di awal/akhir segmen hash: "#tiket/" -> "tiket".
  return decoded.trim().toLowerCase().replace(/^\/+|\/+$/g, "");
}

export function isHashId<S extends HashScope>(
  scope: S,
  value: string,
): value is HashId<S> {
  return HASH_SECTIONS[scope].some((section) => section.id === value);
}

export function resolveHash<S extends HashScope>(
  scope: S,
  rawHash: string,
  fallback: HashId<S>,
): HashId<S> {
  const normalized = normalizeHash(rawHash);
  return isHashId(scope, normalized) ? normalized : fallback;
}

/**
 * Menormalkan pathname: runtutan slash diringkas jadi satu dan trailing
 * slash dibuang (kecuali root "/"). Ini pertahanan terhadap URL rusak
 * seperti "/admin/////" yang pernah muncul di address bar mobile.
 */
export function normalizePathname(pathname: string): string {
  const collapsed = pathname.replace(/\/{2,}/g, "/");
  const withLead = collapsed.startsWith("/") ? collapsed : `/${collapsed}`;
  return withLead.length > 1 ? withLead.replace(/\/+$/, "") : withLead;
}

export function hashHref(pathname: string, hash: string): string {
  const clean = hash.replace(/^#/, "").replace(/^\/+|\/+$/g, "");
  // Pathname kosong berarti "halaman ini juga": hasilnya murni "#tab".
  // Dulu pathname kosong menghasilkan "/#tab" lalu ditempel di belakang
  // pathname aktif menjadi "/admin/#tab", dan tiap klik tab menambah
  // satu "/" lagi ("/admin/////").
  if (pathname === "") return clean === "" ? "" : `#${clean}`;
  const base = normalizePathname(pathname);
  return clean === "" ? base : `${base}#${clean}`;
}

/**
 * URL bersih untuk tab hash pada pathname saat ini, mis.
 * ("/admin/////", "?x=1", "tiket") -> "/admin?x=1#tiket".
 */
export function cleanHashUrl(
  pathname: string,
  search: string,
  hash: string,
): string {
  const cleanSearch =
    search === "" || search.startsWith("?") ? search : `?${search}`;
  return `${normalizePathname(pathname)}${cleanSearch}${hashHref("", hash)}`;
}
