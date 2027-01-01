import type { Metadata } from "next";
import { ReportForm } from "@/components/report-form";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { DatabaseUnavailable } from "@/components/unavailable";
import { getDb } from "@/db";
import { getReportFormData, resolvePrefill, type ReportFormData, type ResolvedPrefill } from "@/db/reports";
import { parseReportPrefill } from "@/lib/report";
import { isStorageConfigured } from "@/lib/storage";

export const metadata: Metadata = {
  title: "Buat laporan",
  description:
    "Laporkan kerusakan fasilitas kampus Universitas Mayasari Bakti, termasuk PC lab per nomor aset.",
};

export const dynamic = "force-dynamic";

export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<{
    room?: string | string[];
    asset?: string | string[];
    divisi?: string | string[];
  }>;
}) {
  const prefillParams = parseReportPrefill(await searchParams);

  let data: ReportFormData | null = null;
  let prefill: ResolvedPrefill = {
    buildingId: null,
    roomId: null,
    assetId: null,
    notice: null,
  };

  if (process.env.DATABASE_URL) {
    try {
      data = await getReportFormData(getDb());
      prefill = resolvePrefill(data, prefillParams);
    } catch {
      data = null;
    }
  }

  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <p className="micro-label flex items-center gap-2 text-muted-foreground">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-umb-emerald" />
            Universitas Mayasari Bakti
          </p>
          <h1 className="mt-4 text-4xl font-semibold leading-[1.02] tracking-[-0.035em] md:text-5xl">
            Buat laporan
          </h1>
          <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">
            Isi lokasi, kategori, dan penjelasan kerusakan. Kategori menentukan
            divisi penanggung jawab secara otomatis, lalu kamu menerima kode
            tiket untuk melacak perbaikan tanpa login.
          </p>

          <div className="mt-10">
            {data ? (
              <ReportForm
                data={data}
                prefill={prefill}
                prefillDivision={prefillParams.division}
                storageConfigured={isStorageConfigured()}
              />
            ) : (
              <DatabaseUnavailable
                title="Form laporan belum tersedia"
                body={
                  prefillParams.asset || prefillParams.room
                    ? "Kode QR kamu terbaca, tetapi database UMB-Care belum terhubung di server ini, jadi lokasi belum bisa diisi dan laporan belum bisa disimpan. Coba lagi nanti, atau hubungi admin kampus."
                    : "Database UMB-Care belum terhubung di server ini, jadi daftar lokasi dan kategori belum bisa dimuat dan laporan belum bisa disimpan. Coba lagi nanti, atau hubungi admin kampus."
                }
              />
            )}
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
