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

/** Maksimal 3 laporan berhasil per 15 menit per IP + identitas pelapor. */
export const reportRateLimiter = new SlidingWindowRateLimiter(
  3,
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

/** IP klien dari header proxy tepercaya Vercel; fallback nilai tetap. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  if (first) return first;
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * Honeypot: field tersembunyi yang hanya diisi bot pengisi formulir
 * otomatis. Manusia tidak pernah melihatnya, jadi isian apa pun berarti
 * kiriman otomatis.
 */
export function isHoneypotFilled(value: unknown): boolean {
  return typeof value === "string" && value.trim().length > 0;
}
