/**
 * Rate limiter sliding-window dalam memori proses.
 *
 * Keterbatasan yang disadari: di lingkungan serverless (Vercel) tiap
 * instance punya memorinya sendiri, jadi batas ini per-instance, bukan
 * global. Cukup untuk meredam iseng/bot sederhana tanpa layanan
 * eksternal; bila nanti butuh batas global, ganti penyimpanannya ke
 * Redis/Upstash di balik antarmuka yang sama.
 */

export interface RateLimitDecision {
  allowed: boolean;
  /** Detik sampai jendela tertua keluar; untuk header Retry-After. */
  retryAfterSeconds: number;
  remaining: number;
}

export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  private prune(key: string, now: number): number[] {
    const cutoff = now - this.windowMs;
    const kept = (this.hits.get(key) ?? []).filter((at) => at > cutoff);
    if (kept.length === 0) this.hits.delete(key);
    else this.hits.set(key, kept);
    return kept;
  }

  /** Memeriksa tanpa mencatat; catat hanya kejadian yang benar-benar terjadi. */
  check(key: string, now: number = Date.now()): RateLimitDecision {
    const kept = this.prune(key, now);
    if (kept.length >= this.limit) {
      const oldest = kept[0] ?? now;
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((oldest + this.windowMs - now) / 1000),
        ),
        remaining: 0,
      };
    }
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remaining: this.limit - kept.length,
    };
  }

  record(key: string, now: number = Date.now()): void {
    const kept = this.prune(key, now);
    kept.push(now);
    this.hits.set(key, kept);
    // Cegah Map tumbuh tanpa batas oleh kunci sekali pakai.
    if (this.hits.size > 5000) {
      for (const candidate of this.hits.keys()) {
        this.prune(candidate, now);
        if (this.hits.size <= 4000) break;
      }
    }
  }

  /** Periksa sekaligus catat bila diizinkan (untuk percobaan login). */
  consume(key: string, now: number = Date.now()): RateLimitDecision {
    const decision = this.check(key, now);
    if (decision.allowed) this.record(key, now);
    return decision;
  }
}

/**
 * Maksimal 3 percobaan laporan per 15 menit per IP + identitas pelapor.
 * Percobaan yang lolos validasi bentuk dasar tercatat meski gagal di
 * tahap server (referensi/upload/simpan); kesalahan ketik pada field
 * dasar dan peringatan duplikat tidak dihitung, jadi pelapor sah tidak
 * terkunci hanya karena sekali typo atau harus mengonfirmasi duplikat.
 */
export const reportRateLimiter = new SlidingWindowRateLimiter(
  3,
  15 * 60 * 1000,
);

/** Batas tambahan per IP saja, agar rotasi kontak tidak menghindar. */
export const reportIpRateLimiter = new SlidingWindowRateLimiter(
  10,
  15 * 60 * 1000,
);

/** Maksimal 60 pemeriksaan duplikat per 15 menit per IP. */
export const duplicateRateLimiter = new SlidingWindowRateLimiter(
  60,
  15 * 60 * 1000,
);

/** Maksimal 10 percobaan login per 15 menit per IP + email. */
export const loginRateLimiter = new SlidingWindowRateLimiter(
  10,
  15 * 60 * 1000,
);

/** Maksimal 10 kali "+1 terdampak" per 15 menit per IP. */
export const affectedRateLimiter = new SlidingWindowRateLimiter(
  10,
  15 * 60 * 1000,
);

function plausibleIp(value: string | null | undefined): string | null {
  const ip = value?.trim() ?? "";
  // Hanya bentuk IPv4/IPv6 wajar; nilai aneh tidak menjadi kunci limiter.
  if (ip.length === 0 || ip.length > 45) return null;
  if (!/^[0-9a-fA-F:.]+$/.test(ip)) return null;
  return ip;
}

/**
 * IP klien dari header yang ditetapkan platform (Vercel), bukan entri
 * pertama x-forwarded-for yang bisa dipalsukan klien untuk merotasi
 * kunci rate-limit. Urutan: x-vercel-forwarded-for, x-real-ip, lalu
 * entri TERAKHIR x-forwarded-for (yang ditambahkan proxy terdekat),
 * terakhir fallback nilai tetap.
 */
export function clientIp(request: Request): string {
  const vercel = plausibleIp(
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0],
  );
  if (vercel) return vercel;
  const real = plausibleIp(request.headers.get("x-real-ip"));
  if (real) return real;
  const forwarded = request.headers.get("x-forwarded-for");
  const entries = forwarded?.split(",") ?? [];
  const last = plausibleIp(entries[entries.length - 1]);
  if (last) return last;
  return "unknown";
}

/**
 * Honeypot: field tersembunyi yang hanya diisi bot pengisi formulir
 * otomatis. Manusia tidak pernah melihatnya, jadi isian apa pun berarti
 * kiriman otomatis.
 */
export function isHoneypotFilled(value: unknown): boolean {
  return typeof value === "string" && value.trim().length > 0;
}
