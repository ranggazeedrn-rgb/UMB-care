"use client";

import { useCallback, useSyncExternalStore } from "react";
import { PrintLabelsButton, QrLabel } from "@/components/qr-label";
import type { QrMasterData } from "@/db/reports";
import { assetQrLabel, roomQrLabel, type QrLabelData } from "@/lib/qr";

const SEED_EXAMPLES: QrMasterData = {
  rooms: [
    {
      id: "contoh-ruangan",
      code: "LAB-KOM-1",
      name: "Lab Komputer 1",
      qrCodeSlug: "LAB1",
      buildingName: "Gedung A",
    },
  ],
  assets: [
    {
      id: "contoh-aset",
      assetCode: "LAB1-PC-14",
      name: "PC Praktikum 14",
      qrCodeSlug: "LAB1-PC14",
      roomName: "Lab Komputer 1",
      roomCode: "LAB-KOM-1",
    },
  ],
};

export function QrLabelGrid({
  data,
  configuredOrigin,
  isExample,
}: {
  data: QrMasterData | null;
  configuredOrigin: string | null;
  isExample: boolean;
}) {
  const subscribe = useCallback(() => () => {}, []);
  const getSnapshot = useCallback(
    () => configuredOrigin ?? window.location.origin,
    [configuredOrigin],
  );
  const getServerSnapshot = useCallback(() => configuredOrigin, [configuredOrigin]);
  const origin = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const source = data ?? SEED_EXAMPLES;
  const labels: QrLabelData[] = origin
    ? [
        ...source.rooms.map((room) => roomQrLabel(origin, room)),
        ...source.assets.map((asset) => assetQrLabel(origin, asset)),
      ]
    : [];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <p className="max-w-2xl leading-relaxed text-muted-foreground">
          {isExample
            ? "Database belum terhubung, jadi yang tampil adalah contoh label dari data seed: ruangan Lab Komputer 1 dan aset LAB1-PC-14. Setelah database terhubung dan seed dijalankan, halaman ini menampilkan label seluruh ruangan dan aset."
            : "Label ruangan dan aset dari master data. Cetak lalu tempel di ruangan dan meja PC; pemindaian membuka form laporan yang sudah terisi lokasinya."}
        </p>
        <PrintLabelsButton />
      </div>
      {!configuredOrigin ? (
        <p className="mt-4 rounded-2xl border border-border bg-card p-4 text-sm leading-relaxed text-card-foreground print:hidden">
          URL pada QR memakai alamat halaman ini saat dibuka. Sebelum mencetak
          untuk ditempel permanen, admin sebaiknya menetapkan{" "}
          <span className="ticket-code font-semibold">NEXT_PUBLIC_APP_URL</span> ke
          domain resmi UMB-Care agar stiker tidak mengarah ke alamat sementara.
        </p>
      ) : null}
      {origin ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3">
          {labels.map((label) => (
            <QrLabel key={`${label.slug}-${label.url}`} label={label} />
          ))}
        </div>
      ) : (
        <p className="mt-8 text-muted-foreground">Menyiapkan label QR...</p>
      )}
    </div>
  );
}
