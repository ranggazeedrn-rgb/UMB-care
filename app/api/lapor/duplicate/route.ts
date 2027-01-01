import { ROUTES } from "@/config/navigation";
import { getDb } from "@/db";
import { findActiveDuplicate } from "@/db/reports";
import { isUuid } from "@/lib/report";

export const dynamic = "force-dynamic";

/**
 * Soft-warn duplikat untuk form /lapor: tiket aktif pada ruangan/aset
 * yang sama, tanpa data pelapor apa pun. Bentuk selalu
 * { duplicate: {...} | null } agar form bisa mengabaikan kegagalan
 * dengan aman dan tetap mengizinkan laporan dikirim.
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
            title: duplicate.title,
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
