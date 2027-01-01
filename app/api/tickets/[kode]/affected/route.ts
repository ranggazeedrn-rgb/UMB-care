import { cookies } from "next/headers";
import { ROUTES } from "@/config/navigation";
import { getDb } from "@/db";
import {
  getAffectedTicketState,
  incrementAffectedCount,
} from "@/db/reports";
import {
  addAffected,
  AFFECTED_COOKIE_MAX_AGE,
  AFFECTED_COOKIE_NAME,
  hasAffected,
  parseAffectedCookie,
  serializeAffectedCookie,
} from "@/lib/affected-cookie";
import { affectedRateLimiter, clientIp } from "@/lib/rate-limit";
import { parseTicketCode } from "@/lib/ticket-code";

export const dynamic = "force-dynamic";

/**
 * "+1 saya juga mengalami ini" tanpa login.
 *
 * Perlindungan berlapis: cookie anonim httpOnly berisi kode tiket yang
 * sudah pernah +1 dari perangkat ini (sekali per tiket per perangkat),
 * rate limit per IP, dan increment atomik hanya untuk tiket aktif di
 * db/reports.ts. Sengaja tidak menulis ticket_logs agar timeline publik
 * tidak tenggelam spam "+1"; angka terdampaknya yang menjadi sinyal.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ kode: string }> },
) {
  if (!process.env.DATABASE_URL) {
    return Response.json(
      {
        error:
          "Database UMB-Care belum terhubung di server ini, jadi tanda terdampak belum bisa disimpan. Coba lagi nanti.",
      },
      { status: 503 },
    );
  }

  const { kode } = await params;
  const parsed = parseTicketCode(decodeURIComponent(kode));
  if (!parsed) {
    return Response.json({ error: "Format kode tiket belum tepat." }, { status: 404 });
  }

  const cookieStore = await cookies();
  const alreadyCodes = parseAffectedCookie(
    cookieStore.get(AFFECTED_COOKIE_NAME)?.value,
  );

  try {
    if (hasAffected(alreadyCodes, parsed.code)) {
      const state = await getAffectedTicketState(getDb(), parsed.code);
      if (!state) {
        return Response.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
      }
      return Response.json(
        {
          already: true,
          ticketCode: state.ticketCode,
          affectedCount: state.affectedCount,
          url: ROUTES.ticketDetail(state.ticketCode),
          error: "Perangkat ini sudah menandai tiket tersebut sebagai terdampak.",
        },
        { status: 409 },
      );
    }

    const limit = affectedRateLimiter.consume(clientIp(request));
    if (!limit.allowed) {
      return Response.json(
        {
          error: `Terlalu banyak tanda terdampak dari perangkat ini. Coba lagi dalam ${Math.ceil(limit.retryAfterSeconds / 60)} menit.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) },
        },
      );
    }

    const result = await incrementAffectedCount(getDb(), parsed.code);
    if (!result.ok) {
      if (result.reason === "not-found") {
        return Response.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
      }
      return Response.json(
        {
          ticketCode: result.ticketCode,
          affectedCount: result.affectedCount,
          url: ROUTES.ticketDetail(result.ticketCode),
          error: "Tiket ini sudah tidak aktif, jadi tanda terdampak tidak ditambah.",
        },
        { status: 409 },
      );
    }

    cookieStore.set(
      AFFECTED_COOKIE_NAME,
      serializeAffectedCookie(addAffected(alreadyCodes, result.ticketCode)),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: AFFECTED_COOKIE_MAX_AGE,
        path: "/",
      },
    );

    return Response.json({
      ticketCode: result.ticketCode,
      affectedCount: result.affectedCount,
      url: ROUTES.ticketDetail(result.ticketCode),
    });
  } catch {
    return Response.json(
      { error: "Tanda terdampak belum bisa disimpan karena gangguan server. Coba lagi." },
      { status: 500 },
    );
  }
}
