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

  return decoded.trim().toLowerCase();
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

export function hashHref(pathname: string, hash: string): string {
  const base = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const clean = hash.replace(/^#/, "");
  return clean === "" ? base : `${base}#${clean}`;
}
