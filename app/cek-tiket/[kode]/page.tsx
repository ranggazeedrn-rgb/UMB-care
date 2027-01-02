import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CheckTicketForm } from "@/components/check-ticket-form";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { TicketDetail } from "@/components/ticket-detail";
import { DatabaseUnavailable } from "@/components/unavailable";
import { getDb } from "@/db";
import { getPublicTicket, type PublicTicket } from "@/db/reports";
import { loadDbValue } from "@/lib/db-result";
import { parseTicketCode } from "@/lib/ticket-code";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ kode: string }>;
}): Promise<Metadata> {
  const { kode } = await params;
  const parsed = parseTicketCode(decodeURIComponent(kode));
  return {
    title: parsed ? `Tiket ${parsed.code}` : "Cek tiket",
    description:
      "Periksa status dan riwayat perbaikan tiket fasilitas kampus Universitas Mayasari Bakti.",
  };
}

function NotFound({ code }: { code: string }) {
  const parsed = parseTicketCode(code);
  return (
    <div className="rounded-2xl border border-border bg-card p-6 text-center text-card-foreground sm:p-8">
      <Image
        src="/empty-state.jpg"
        alt=""
        width={800}
        height={800}
        sizes="160px"
        className="mx-auto h-40 w-40 rounded-2xl object-contain opacity-90 mix-blend-lighten"
      />
      <h1 className="mt-4 text-3xl font-semibold leading-tight">
        {parsed ? "Tiket tidak ditemukan" : "Format kode tiket belum tepat"}
      </h1>
      <p className="mx-auto mt-3 max-w-xl leading-relaxed text-muted-foreground">
        {parsed ? (
          <>
            Tidak ada tiket dengan kode{" "}
            <span className="ticket-code font-semibold text-foreground">{parsed.code}</span>.
            Periksa lagi kode yang kamu terima setelah melapor, termasuk tahun dan
            nomor urutnya.
          </>
        ) : (
          "Kode tiket berformat UMBC-2027-0012. Periksa lagi kode yang kamu terima setelah melapor."
        )}
      </p>
      <div className="mx-auto mt-8 max-w-xl text-left">
        <CheckTicketForm idPrefix="cek-ulang" />
      </div>
      <p className="mt-6 text-sm text-muted-foreground">
        Belum punya kode tiket?{" "}
        <Link href="/lapor" className="font-semibold text-foreground underline underline-offset-4">
          Buat laporan baru
        </Link>
        .
      </p>
    </div>
  );
}

export default async function TicketPage({
  params,
}: {
  params: Promise<{ kode: string }>;
}) {
  const { kode } = await params;
  const rawCode = decodeURIComponent(kode);
  const parsed = parseTicketCode(rawCode);

  // Bedakan tiket tidak ditemukan dari gangguan database (audit L2):
  // yang pertama menampilkan not-found, yang kedua fallback jujur.
  let ticket: PublicTicket | null = null;
  let databaseReady = false;
  let loadFailed = false;
  if (parsed && process.env.DATABASE_URL) {
    const result = await loadDbValue("status tiket publik", () =>
      getPublicTicket(getDb(), parsed.code),
    );
    if (result.state === "ok") {
      ticket = result.value;
      databaseReady = true;
    } else if (result.state === "not-found") {
      databaseReady = true;
    } else {
      loadFailed = true;
    }
  }

  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <p className="micro-label mb-6 text-muted-foreground">[ Cek tiket ] Universitas Mayasari Bakti</p>
          {!parsed ? (
            <NotFound code={rawCode} />
          ) : !databaseReady ? (
            <DatabaseUnavailable
              title="Status tiket belum bisa dimuat"
              body={
                loadFailed
                  ? "Layanan database sementara tidak tersedia, silakan coba lagi sebentar lagi. Kode tiketmu tetap berlaku — ini bukan berarti tiketmu tidak ditemukan."
                  : "Database UMB-Care belum terhubung di server ini, jadi status tiket belum bisa diperiksa. Kode tiketmu tetap berlaku. Coba lagi nanti, atau hubungi admin kampus."
              }
              retryHref={`/cek-tiket/${encodeURIComponent(rawCode)}`}
            />
          ) : ticket ? (
            <TicketDetail ticket={ticket} />
          ) : (
            <NotFound code={rawCode} />
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
