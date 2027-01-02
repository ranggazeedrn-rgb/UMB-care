"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { Search } from "lucide-react";
import { PrintLabelsButton, QrLabel } from "@/components/qr-label";
import type { QrMasterData } from "@/db/reports";
import {
  assetQrLabel,
  filterQrLabels,
  qrPrintEnabled,
  roomQrLabel,
  type QrLabelData,
  type QrLoadState,
} from "@/lib/qr";
import { cn } from "@/lib/utils";

const SEED_EXAMPLES: QrMasterData = {
  rooms: [
    {
      id: "contoh-ruangan",
      code: "LAB-208",
      name: "Lab Komputer 208",
      floor: 2,
      qrCodeSlug: "LAB-208",
      buildingName: "Gedung Utama Universitas Mayasari Bakti",
    },
  ],
  assets: [
    {
      id: "contoh-aset",
      assetCode: "LAB208-PC-14",
      name: "PC Praktikum 14",
      qrCodeSlug: "LAB208-PC-14",
      roomName: "Lab Komputer 208",
      roomCode: "LAB-208",
      roomFloor: 2,
    },
  ],
};

export function QrLabelGrid({
  data,
  configuredOrigin,
  loadState,
}: {
  data: QrMasterData | null;
  configuredOrigin: string | null;
  loadState: QrLoadState;
}) {
  const isExample = loadState === "example";
  const printEnabled = qrPrintEnabled(loadState);
  const subscribe = useCallback(() => () => {}, []);
  const getSnapshot = useCallback(
    () => configuredOrigin ?? window.location.origin,
    [configuredOrigin],
  );
  const getServerSnapshot = useCallback(() => configuredOrigin, [configuredOrigin]);
  const origin = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const [floor, setFloor] = useState<number | null>(null);
  const [roomCode, setRoomCode] = useState("");
  const [query, setQuery] = useState("");

  const source = data ?? SEED_EXAMPLES;
  const labels: QrLabelData[] = useMemo(
    () =>
      origin
        ? [
            ...source.rooms.map((room) => roomQrLabel(origin, room)),
            ...source.assets.map((asset) => assetQrLabel(origin, asset)),
          ]
        : [],
    [origin, source],
  );
  const filtered = useMemo(
    () => filterQrLabels(labels, { floor, roomCode, query }),
    [labels, floor, roomCode, query],
  );
  const floors = useMemo(
    () =>
      [...new Set(source.rooms.map((room) => room.floor))].sort((a, b) => a - b),
    [source.rooms],
  );

  const filterButtonClass = (active: boolean) =>
    cn(
      "flex min-h-11 items-center justify-center rounded-xl border px-4 text-sm font-medium transition-colors",
      active
        ? "border-umb-emerald/60 bg-status-selesai-soft text-status-selesai-foreground"
        : "border-white/[0.12] bg-white/[0.03] text-muted-foreground hover:text-foreground",
    );

  if (loadState === "error") {
    return (
      <div>
        <div
          role="alert"
          className="rounded-2xl border border-destructive/50 bg-destructive/10 p-5 print:hidden"
        >
          <p className="font-semibold">
            Label QR belum bisa dimuat — layanan database sementara tidak
            tersedia.
          </p>
          <p className="mt-2 leading-relaxed text-muted-foreground">
            Silakan coba lagi sebentar lagi. Label contoh sengaja tidak
            ditampilkan dan tombol cetak dinonaktifkan agar tidak ada QR
            contoh yang salah tercetak dan ditempel.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <a
              href="/qr"
              className="inline-flex min-h-12 items-center rounded-xl bg-primary px-5 font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              Coba lagi
            </a>
            <PrintLabelsButton count={0} disabled />
          </div>
        </div>
      </div>
    );
  }

  if (loadState === "empty") {
    return (
      <div>
        <div className="rounded-2xl border border-border bg-card p-5 print:hidden">
          <p className="font-semibold">Belum ada ruangan atau aset aktif.</p>
          <p className="mt-2 leading-relaxed text-muted-foreground">
            Master data masih kosong, jadi belum ada label QR yang bisa
            dicetak. Tambahkan ruangan/aset lewat dashboard admin, lalu muat
            ulang halaman ini.
          </p>
          <div className="mt-4">
            <PrintLabelsButton count={0} disabled />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <p className="max-w-2xl leading-relaxed text-muted-foreground">
          {isExample
            ? "Database belum terhubung, jadi yang tampil adalah contoh label dari data seed: ruangan Lab Komputer 208 dan aset LAB208-PC-14 — contoh ini tidak bisa dicetak. Setelah database terhubung dan seed dijalankan, halaman ini menampilkan label seluruh ruangan dan aset aktif."
            : "Label ruangan dan aset aktif dari master data. Cetak lalu tempel di ruangan dan meja PC; pemindaian membuka form laporan yang sudah terisi lokasinya."}
        </p>
        <PrintLabelsButton count={filtered.length} disabled={!printEnabled} />
      </div>
      {!configuredOrigin ? (
        <p className="mt-4 rounded-2xl border border-border bg-card p-4 text-sm leading-relaxed text-card-foreground print:hidden">
          URL pada QR memakai alamat halaman ini saat dibuka. Sebelum mencetak
          untuk ditempel permanen, admin sebaiknya menetapkan{" "}
          <span className="ticket-code font-semibold">NEXT_PUBLIC_APP_URL</span> ke
          domain resmi UMB-Care agar stiker tidak mengarah ke alamat sementara.
        </p>
      ) : null}

      <div className="mt-6 space-y-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter lantai">
          <button
            type="button"
            aria-pressed={floor === null}
            onClick={() => setFloor(null)}
            className={filterButtonClass(floor === null)}
          >
            Semua lantai
          </button>
          {floors.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={floor === value}
              onClick={() => setFloor(value)}
              className={filterButtonClass(floor === value)}
            >
              Lantai {value}
            </button>
          ))}
          <label className="sr-only" htmlFor="qr-filter-ruangan">
            Filter ruangan
          </label>
          <select
            id="qr-filter-ruangan"
            value={roomCode}
            onChange={(event) => setRoomCode(event.target.value)}
            className="ticket-code min-h-11 rounded-xl border border-input bg-background px-3 text-sm text-foreground"
          >
            <option value="">Semua ruangan</option>
            {source.rooms.map((room) => (
              <option key={room.id} value={room.code}>
                {room.code} · {room.name}
              </option>
            ))}
          </select>
        </div>
        <div className="relative max-w-md">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
          <label className="sr-only" htmlFor="qr-cari">
            Cari kode atau nama aset
          </label>
          <input
            id="qr-cari"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari kode/nama, mis. LAB208-PC-14"
            autoComplete="off"
            spellCheck={false}
            className="ticket-code min-h-11 w-full rounded-xl border border-input bg-background pl-10 pr-3 text-sm text-foreground placeholder:text-muted-foreground"
          />
        </div>
        <p role="status" className="text-sm text-muted-foreground">
          Menampilkan{" "}
          <span className="ticket-code font-semibold text-foreground">
            {filtered.length}
          </span>{" "}
          dari{" "}
          <span className="ticket-code font-semibold text-foreground">
            {labels.length}
          </span>{" "}
          label.
        </p>
      </div>

      {origin ? (
        filtered.length > 0 ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3">
            {filtered.map((label) => (
              <QrLabel
                key={`${label.slug}-${label.url}`}
                label={label}
                actionsDisabled={!printEnabled}
              />
            ))}
          </div>
        ) : (
          <p className="mt-8 rounded-2xl border border-border bg-card p-5 text-muted-foreground print:hidden">
            Tidak ada label yang cocok dengan filter ini. Longgarkan filter
            lantai/ruangan atau kosongkan pencarian.
          </p>
        )
      ) : (
        <p className="mt-8 text-muted-foreground">Menyiapkan label QR...</p>
      )}
    </div>
  );
}
