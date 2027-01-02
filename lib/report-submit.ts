/**
 * Orkestrasi pengiriman laporan dengan foto, dipisah dari route agar
 * urutannya bisa diuji: validasi referensi database DULU, baru upload
 * foto, baru buat tiket. Bila pembuatan tiket gagal setelah upload,
 * object foto dihapus (cleanup orphan) secara best-effort.
 */
export async function submitReportWithPhoto<T>(deps: {
  /** Validasi input + referensi DB; melempar error bila tidak sah. */
  validateReferences: () => Promise<void>;
  /** Upload foto; mengembalikan path object internal, null bila tanpa foto. */
  uploadPhoto: () => Promise<string | null>;
  /** Membuat tiket dengan path foto (atau null). */
  createReport: (photoPath: string | null) => Promise<T>;
  /** Menghapus object foto hasil upload; best-effort. */
  deletePhoto: (photoPath: string) => Promise<unknown>;
  /** Pencatat kegagalan cleanup di server. */
  onCleanupError?: (error: unknown) => void;
}): Promise<T> {
  await deps.validateReferences();
  const photoPath = await deps.uploadPhoto();
  try {
    return await deps.createReport(photoPath);
  } catch (error) {
    if (photoPath) {
      try {
        await deps.deletePhoto(photoPath);
      } catch (cleanupError) {
        deps.onCleanupError?.(cleanupError);
      }
    }
    throw error;
  }
}
