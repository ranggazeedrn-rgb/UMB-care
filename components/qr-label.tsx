"use client";

import { QRCodeSVG } from "qrcode.react";
import type { QrLabelData } from "@/lib/qr";

/**
 * Label stiker QR siap cetak. Selalu latar putih tinta hitam lewat
 * utilitas qr-print Phase 1, apa pun tema layar, agar pemindai andal.
 */
export function QrLabel({ label }: { label: QrLabelData }) {
  return (
    <figure
      data-qr-print
      className="qr-print flex flex-col items-center gap-3 rounded-2xl border border-border p-5 text-center"
    >
      <QRCodeSVG
        value={label.url}
        size={176}
        level="M"
        marginSize={2}
        bgColor="#ffffff"
        fgColor="#000000"
        title={`QR laporan ${label.title}`}
      />
      <figcaption className="w-full">
        <p className="ticket-code break-all text-lg font-semibold leading-tight">
          {label.title}
        </p>
        <p className="mt-1 text-sm leading-snug">{label.subtitle}</p>
        <p className="mt-3 text-xs leading-relaxed">
          Pindai untuk melaporkan kerusakan di UMB-Care.
          <br />
          Kode manual: <span className="ticket-code font-semibold">{label.slug}</span>
        </p>
        <p className="ticket-code mt-2 break-all text-[11px] leading-snug">
          {label.url}
        </p>
      </figcaption>
    </figure>
  );
}

export function PrintLabelsButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="min-h-12 rounded-xl bg-primary px-6 font-medium text-primary-foreground transition-opacity hover:opacity-90 print:hidden"
    >
      Cetak label
    </button>
  );
}
