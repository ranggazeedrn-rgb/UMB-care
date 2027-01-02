import type { Metadata } from "next";
import { QrLabelGrid } from "@/components/qr-label-grid";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { getDb } from "@/db";
import { getQrMasterData, type QrMasterData } from "@/db/reports";
import { loadDbValue } from "@/lib/db-result";
import { qrLoadState } from "@/lib/qr";

export const metadata: Metadata = {
  title: "Label QR ruangan dan aset",
  description:
    "Label QR siap cetak untuk ruangan dan PC lab Universitas Mayasari Bakti. Pemindaian membuka form laporan UMB-Care yang sudah terisi lokasinya.",
};

export const dynamic = "force-dynamic";

export default async function QrPage() {
  // Bedakan gagal memuat DB dari belum ada data dan dari mode contoh
  // (database belum terhubung) agar label contoh tidak diam-diam tampil
  // saat database bermasalah (temuan audit L3).
  const databaseConfigured = Boolean(process.env.DATABASE_URL);
  let data: QrMasterData | null = null;
  let loadFailed = false;
  if (databaseConfigured) {
    const result = await loadDbValue("master data label QR", () =>
      getQrMasterData(getDb()),
    );
    if (result.state === "ok") {
      data = result.value;
    } else {
      loadFailed = true;
    }
  }
  const loadState = qrLoadState({
    databaseConfigured,
    loadFailed,
    roomCount: data?.rooms.length ?? 0,
    assetCount: data?.assets.length ?? 0,
  });

  const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL?.trim() || null;

  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <p className="micro-label text-muted-foreground print:hidden">
            Universitas Mayasari Bakti
          </p>
          <h1 className="mt-4 text-4xl font-semibold leading-[1.02] tracking-[-0.035em] md:text-5xl print:hidden">
            Label QR ruangan dan aset
          </h1>
          <div className="mt-8">
            <QrLabelGrid
              data={data}
              configuredOrigin={configuredOrigin}
              loadState={loadState}
            />
          </div>
        </div>
      </main>
      <div className="print:hidden">
        <SiteFooter />
      </div>
    </>
  );
}
