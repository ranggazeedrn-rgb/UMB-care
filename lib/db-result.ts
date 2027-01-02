/**
 * Klasifikasi hasil muat data dari database (temuan audit L2/L3).
 *
 * Gangguan koneksi/query tidak boleh ditelan menjadi state yang
 * menyesatkan ("belum login", "tiket tidak ditemukan", "data kosong",
 * atau label QR contoh). Setiap pemuatan dibedakan menjadi:
 * - `ok`: query berhasil dan datanya ada (termasuk koleksi kosong —
 *   array/objek kosong adalah data sah, bukan kegagalan);
 * - `not-found`: query berhasil tetapi baris yang dicari tidak ada;
 * - `unavailable`: query gagal (koneksi/query error) — UI menampilkan
 *   fallback jujur, detail teknis hanya masuk log server.
 */

export type DbLoadResult<T> =
  | { state: "ok"; value: T }
  | { state: "not-found" }
  | { state: "unavailable" };

export const DATABASE_UNAVAILABLE_MESSAGE =
  "Layanan database sementara tidak tersedia, silakan coba lagi sebentar lagi.";

/** Klasifikasi murni dari nilai hasil query yang sudah berhasil. */
export function classifyDbValue<T>(
  value: T | null | undefined,
): DbLoadResult<T> {
  return value === null || value === undefined
    ? { state: "not-found" }
    : { state: "ok", value };
}

/**
 * Menjalankan query dan mengklasifikasikan hasilnya. Error dicatat di
 * log server dengan label konteks; pemanggil hanya menerima state
 * `unavailable` tanpa detail internal.
 */
export async function loadDbValue<T>(
  label: string,
  load: () => Promise<T | null | undefined>,
): Promise<DbLoadResult<T>> {
  try {
    return classifyDbValue(await load());
  } catch (error) {
    console.error(`[db] ${label} gagal dimuat:`, error);
    return { state: "unavailable" };
  }
}
