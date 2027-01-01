/**
 * Aturan foto bukti laporan. PRD belum menetapkan batas tipe/ukuran,
 * jadi batas ini dipilih konservatif dan dipakai sama di klien dan server.
 */

export const PHOTO_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export const PHOTO_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export type PhotoMimeType = keyof typeof PHOTO_TYPES;

export function isPhotoMimeType(value: string): value is PhotoMimeType {
  return value in PHOTO_TYPES;
}

export interface PhotoMeta {
  name: string;
  size: number;
  type: string;
}

/** Mengembalikan pesan error Bahasa Indonesia, atau null bila valid. */
export function validatePhotoMeta(photo: PhotoMeta): string | null {
  if (photo.size <= 0) {
    return "File foto kosong. Pilih foto lain.";
  }
  if (photo.size > PHOTO_MAX_BYTES) {
    return "Ukuran foto maksimal 5 MB. Kompres atau pilih foto yang lebih kecil.";
  }
  if (!isPhotoMimeType(photo.type)) {
    return "Foto harus berformat JPG, PNG, atau WebP.";
  }
  return null;
}

/**
 * Memeriksa magic bytes agar file yang diganti ekstensinya tidak lolos
 * hanya karena mengaku sebagai gambar lewat Content-Type.
 */
export function sniffPhotoType(bytes: Uint8Array): PhotoMimeType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  ) {
    return "image/webp";
  }
  return null;
}

export function validatePhotoBytes(
  photo: PhotoMeta,
  bytes: Uint8Array,
): string | null {
  const metaError = validatePhotoMeta(photo);
  if (metaError) return metaError;
  if (bytes.length !== photo.size) {
    return "Foto tidak terbaca utuh. Coba unggah ulang.";
  }
  const sniffed = sniffPhotoType(bytes);
  if (!sniffed || sniffed !== photo.type) {
    return "Isi file tidak cocok dengan format foto JPG, PNG, atau WebP.";
  }
  return null;
}
