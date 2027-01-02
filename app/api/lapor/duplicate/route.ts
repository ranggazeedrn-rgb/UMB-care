import { ROUTES } from "@/config/navigation";
import { getDb } from "@/db";
import { findActiveDuplicate } from "@/db/reports";
import { clientIp, duplicateRateLimiter } from "@/lib/rate-limit";
import { isUuid } from "@/lib/report";

export const dynamic = "force-dynamic";

/**
 * Soft-warn duplikat untuk form /lapor: tiket aktif pada ruangan/aset
 * yang sama. Respons seminimal mungkin — hanya kode, status, dan
 * jumlah terdampak yang dibutuhkan banner "+1"; judul, deskripsi, dan
 * PII tidak pernah dikembalikan endpoint tanpa autentikasi ini.
 * Dibatasi rate-limit per IP agar tidak dipakai enumerasi tiket.
 * Bentuk selalu { duplicate: {...} | null } agar form bisa mengabaikan
 * kegagalan dengan aman dan tetap mengizinkan laporan dikirim.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const roomId = params.get("roomId") ?? "";
  const assetId = params.get("assetId");

  if (!isUuid(roomId) || (assetId !== null && assetId !== "" && !isUuid(assetId))) {
    return Response.json(
      { duplicate: null, error: "Parameter ruangan/aset tidak valid." },
      { status: 400 },
    );
  }
  const limit = duplicateRateLimiter.consume(clientIp(request));
  if (!limit.allowed) {
    return Response.json(
      { duplicate: null, error: "Terlalu banyak pemeriksaan. Coba lagi sebentar lagi." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }
  if (!process.env.DATABASE_URL) {
    return Response.json(
      { duplicate: null, error: "Database UMB-Care belum terhubung di server ini." },
      { status: 503 },
    );
  }

  try {
    const duplicate = await findActiveDuplicate(
      getDb(),
      roomId,
      assetId ? assetId : null,
    );
    return Response.json({
      duplicate: duplicate
        ? {
            ticketCode: duplicate.ticketCode,
            status: duplicate.status,
            affectedCount: duplicate.affectedCount,
            url: ROUTES.ticketDetail(duplicate.ticketCode),
          }
        : null,
    });
  } catch {
    return Response.json(
      { duplicate: null, error: "Pemeriksaan duplikat belum bisa dilakukan." },
      { status: 500 },
    );
  }
}
