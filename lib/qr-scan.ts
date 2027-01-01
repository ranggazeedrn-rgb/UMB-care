/**
 * Parsing murni hasil pindai QR PC di form /lapor.
 *
 * Bentuk yang diterima:
 * - URL penuh/relatif stiker: "https://…/lapor?asset=LAB208-PC-14",
 *   "/lapor?asset=LAB208-PC-14"
 * - Query mentah: "asset=LAB208-PC-14" (boleh diawali "?")
 * - Kode aset mentah: "LAB208-PC-14"
 * - Slug tanpa hubung terakhir: "LAB208-PC14" -> "LAB208-PC-14"
 * - Format stiker lama: "LAB1-PC-14" / "LAB1-PC14" (dan LAB2-…)
 *
 * Selain itu ditolak (null): sampah, path traversal, path selain /lapor,
 * dan string terlalu panjang. Hasil selalu kode baku huruf besar dengan
 * nomor PC dua digit, atau null.
 */

const MAX_SCAN_LENGTH = 300;

// LAB208/LAB209 (denah baru) atau LAB1/LAB2 (stiker lama), lalu -PC-?NN.
const PC_CODE_PATTERN = /^(LAB(?:208|209|1|2))-PC-?(\d{1,2})$/;

function normalizePcCode(candidate: string): string | null {
  const match = PC_CODE_PATTERN.exec(candidate.trim().toUpperCase());
  if (!match) return null;
  const number = Number(match[2]);
  if (number < 1 || number > 99) return null;
  return `${match[1]}-PC-${String(number).padStart(2, "0")}`;
}

export function parsePcQr(raw: string): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || value.length > MAX_SCAN_LENGTH) return null;
  // Path traversal / karakter kontrol / backslash tidak pernah sah di QR PC.
  if (value.includes("..") || value.includes("\\") || /[\u0000-\u001f\u007f]/.test(value)) {
    return null;
  }

  // Query mentah: "asset=…" atau "?asset=…".
  const bareQuery = value.startsWith("?") ? value.slice(1) : value;
  if (/^asset=/i.test(bareQuery)) {
    const asset = new URLSearchParams(bareQuery).get("asset");
    return asset ? normalizePcCode(asset) : null;
  }

  // URL penuh atau path relatif: hanya /lapor dengan parameter asset.
  if (value.includes("://") || value.startsWith("/")) {
    let url: URL;
    try {
      url = new URL(value, "https://umb-care.invalid");
    } catch {
      return null;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.pathname !== "/lapor") return null;
    const asset = url.searchParams.get("asset");
    return asset ? normalizePcCode(asset) : null;
  }

  // Kode/slug mentah.
  return normalizePcCode(value);
}

/**
 * Alias stiker lama ke lab denah baru: LAB1 adalah lab pertama (kini
 * Lab Komputer 208) dan LAB2 lab kedua (kini Lab Komputer 209), jadi
 * stiker lama yang masih tertempel tetap menemukan PC-nya saat dipindai
 * dari form. Prefill URL lama tetap jatuh ke pilihan manual (master lama
 * nonaktif tidak ada di data form); alias ini hanya untuk hasil scan.
 */
const LEGACY_LAB_ALIAS: Record<string, string> = {
  LAB1: "LAB208",
  LAB2: "LAB209",
};

export function legacyPcAlias(code: string): string | null {
  const match = /^(LAB[12])-PC-(\d{2})$/.exec(code.trim().toUpperCase());
  if (!match) return null;
  return `${LEGACY_LAB_ALIAS[match[1]]}-PC-${match[2]}`;
}

export interface PcAssetLike {
  id: string;
  roomId: string;
  assetCode: string;
  qrCodeSlug: string;
}

/**
 * Mencari aset PC dari kode hasil parsePcQr di daftar aset form, cocok
 * lewat assetCode atau qrCodeSlug, termasuk alias stiker lama.
 */
export function findPcAsset<T extends PcAssetLike>(
  assets: readonly T[],
  code: string,
): T | null {
  const wanted = new Set(
    [code.trim().toUpperCase(), legacyPcAlias(code)].filter(
      (value): value is string => value !== null,
    ),
  );
  return (
    assets.find(
      (asset) =>
        wanted.has(asset.assetCode.toUpperCase()) ||
        wanted.has(asset.qrCodeSlug.toUpperCase()),
    ) ?? null
  );
}

export interface PcAssetMatch<T extends PcAssetLike> {
  asset: T;
  /** false berarti PC hasil scan berada di lab/ruangan sebelah. */
  sameRoom: boolean;
}

/** Pencocokan + deteksi lab sebelah untuk dipakai form scan. */
export function matchPcAsset<T extends PcAssetLike>(
  assets: readonly T[],
  code: string,
  currentRoomId: string | null,
): PcAssetMatch<T> | null {
  const asset = findPcAsset(assets, code);
  if (!asset) return null;
  return { asset, sameRoom: currentRoomId !== null && asset.roomId === currentRoomId };
}

/** Nomor PC dua digit dari kode aset, mis. LAB208-PC-14 -> "14". */
export function pcNumberFromAssetCode(assetCode: string): string | null {
  const match = /-PC-(\d{2})$/.exec(assetCode.trim().toUpperCase());
  return match ? match[1] : null;
}
