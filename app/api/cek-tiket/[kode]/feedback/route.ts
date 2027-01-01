import { getDb } from "@/db";
import { submitTicketFeedback } from "@/db/reports";

export const dynamic = "force-dynamic";

const REASON_MESSAGES = {
  "invalid-code": "Format kode tiket belum tepat.",
  "not-found": "Tiket tidak ditemukan.",
  "not-resolved": "Umpan balik hanya bisa diberikan setelah tiket selesai.",
  "already-rated": "Tiket ini sudah pernah dinilai.",
  "invalid-rating": "Penilaian harus berupa bintang 1 sampai 5.",
} as const;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ kode: string }> },
) {
  if (!process.env.DATABASE_URL) {
    return Response.json(
      {
        error:
          "Database UMB-Care belum terhubung di server ini, jadi umpan balik belum bisa disimpan. Coba lagi nanti.",
      },
      { status: 503 },
    );
  }

  const { kode } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Data umpan balik tidak terbaca. Muat ulang halaman lalu coba lagi." },
      { status: 400 },
    );
  }

  const rating =
    typeof body === "object" && body !== null && "rating" in body
      ? Number((body as { rating: unknown }).rating)
      : Number.NaN;
  const feedback =
    typeof body === "object" && body !== null && "feedback" in body
      ? String((body as { feedback: unknown }).feedback ?? "")
      : null;

  try {
    const result = await submitTicketFeedback(
      getDb(),
      decodeURIComponent(kode),
      rating,
      feedback,
    );
    if (!result.ok) {
      const status =
        result.reason === "not-found"
          ? 404
          : result.reason === "invalid-code" || result.reason === "invalid-rating"
            ? 422
            : 409;
      return Response.json({ error: REASON_MESSAGES[result.reason] }, { status });
    }
    return Response.json({ ok: true });
  } catch {
    return Response.json(
      { error: "Umpan balik belum bisa disimpan karena gangguan server. Coba lagi." },
      { status: 500 },
    );
  }
}
