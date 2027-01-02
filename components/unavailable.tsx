import Link from "next/link";
import { CircleAlert } from "lucide-react";
import { ROUTES } from "@/config/navigation";

export function DatabaseUnavailable({
  title = "Layanan belum tersedia",
  body = "Database UMB-Care belum terhubung di server ini, jadi data belum bisa dimuat atau disimpan. Coba lagi nanti, atau hubungi admin kampus bila keadaan ini berlanjut.",
  retryHref,
}: {
  title?: string;
  body?: string;
  /** Bila diisi, tampilkan tombol muat ulang halaman ini. */
  retryHref?: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-6 text-card-foreground sm:p-8">
      <p className="flex items-center gap-2 text-2xl font-semibold">
        <CircleAlert aria-hidden className="h-6 w-6 shrink-0" />
        {title}
      </p>
      <p className="mt-3 max-w-xl leading-relaxed text-muted-foreground">{body}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        {retryHref ? (
          <Link
            href={retryHref}
            className="inline-flex min-h-12 items-center rounded-xl bg-primary px-5 font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            Coba lagi
          </Link>
        ) : null}
        <Link
          href={ROUTES.home}
          className="inline-flex min-h-12 items-center rounded-xl border border-white/20 bg-white/[0.03] px-5 font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          Kembali ke beranda
        </Link>
      </div>
    </div>
  );
}
