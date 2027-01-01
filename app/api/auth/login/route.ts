import { cookies } from "next/headers";
import { getDb } from "@/db";
import { verifyStaffLogin } from "@/db/auth";
import {
  createSessionToken,
  readAuthSecret,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/auth";
import { clientIp, loginRateLimiter } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const GENERIC_ERROR =
  "Email atau password salah, atau akun tidak memiliki akses petugas.";

export async function POST(request: Request) {
  const secret = readAuthSecret();
  if (!process.env.DATABASE_URL || !secret) {
    return Response.json(
      {
        error:
          "Login petugas belum dikonfigurasi di server ini. Hubungi admin kampus.",
      },
      { status: 503 },
    );
  }

  let email = "";
  let password = "";
  try {
    const body = (await request.json()) as {
      email?: unknown;
      password?: unknown;
    };
    email = typeof body.email === "string" ? body.email.trim() : "";
    password = typeof body.password === "string" ? body.password : "";
  } catch {
    return Response.json({ error: GENERIC_ERROR }, { status: 400 });
  }
  if (!email || !password || password.length > 200) {
    return Response.json({ error: GENERIC_ERROR }, { status: 401 });
  }

  const limit = loginRateLimiter.consume(
    `${clientIp(request)}:${email.toLowerCase()}`,
  );
  if (!limit.allowed) {
    return Response.json(
      {
        error: `Terlalu banyak percobaan login. Coba lagi dalam ${Math.ceil(limit.retryAfterSeconds / 60)} menit.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  try {
    const user = await verifyStaffLogin(getDb(), email, password);
    if (!user) {
      return Response.json({ error: GENERIC_ERROR }, { status: 401 });
    }
    const token = createSessionToken(
      { userId: user.id, role: user.role },
      secret,
    );
    (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions());
    return Response.json({
      ok: true,
      role: user.role,
      redirectTo: user.role === "ADMIN" ? "/admin" : "/teknisi",
    });
  } catch {
    return Response.json(
      { error: "Login belum bisa diproses karena gangguan server." },
      { status: 500 },
    );
  }
}
