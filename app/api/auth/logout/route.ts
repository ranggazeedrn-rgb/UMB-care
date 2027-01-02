import { cookies } from "next/headers";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Logout petugas. Pemeriksaan Origin sama-host menolak logout paksa
 * lintas situs (CSRF); request tanpa Origin (klien non-browser yang
 * sah) tetap diterima karena cookie session sameSite=lax dan efeknya
 * hanya mengakhiri sesi sendiri.
 */
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin) {
    let originHost: string | null = null;
    try {
      originHost = new URL(origin).host;
    } catch {
      originHost = null;
    }
    if (!originHost || originHost !== new URL(request.url).host) {
      return Response.json({ error: "Origin tidak valid." }, { status: 403 });
    }
  }
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json({ error: "Origin tidak valid." }, { status: 403 });
  }
  (await cookies()).set(SESSION_COOKIE, "", {
    ...sessionCookieOptions(),
    maxAge: 0,
  });
  return Response.json({ ok: true });
}
