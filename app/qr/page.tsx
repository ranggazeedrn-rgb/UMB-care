import type { Metadata } from "next";
import { QrLabelGrid } from "@/components/qr-label-grid";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { getDb } from "@/db";
import { getQrMasterData, type QrMasterData } from "@/db/reports";

export const metadata: Metadata = {
  title: "Label QR ruangan dan aset",
  description:
    "Label QR siap cetak untuk ruangan dan PC lab Universitas Mayasari Bakti. Pemindaian membuka form laporan UMB-Care yang sudah terisi lokasinya.",
};

export const dynamic = "force-dynamic";

export default async function QrPage() {
  let data: QrMasterData | null = null;
  if (process.env.DATABASE_URL) {
    try {
      data = await getQrMasterData(getDb());
      if (data.rooms.length === 0 && data.assets.length === 0) data = null;
    } catch {
      data = null;
    }
  }

  const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL?.trim() || null;

  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <p className="ticket-code text-sm font-bold text-muted-foreground print:hidden">
            Universitas Mayasari Bakti
          </p>
          <h1 className="mt-3 font-display text-4xl font-bold leading-tight sm:text-5xl print:hidden">
            Label QR ruangan dan aset
          </h1>
          <div className="mt-8">
            <QrLabelGrid
              data={data}
              configuredOrigin={configuredOrigin}
              isExample={data === null}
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
