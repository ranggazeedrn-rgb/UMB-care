"use client";

import { useRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Download, Printer } from "lucide-react";
import type { QrLabelData } from "@/lib/qr";

/**
 * Label stiker QR siap cetak. Selalu latar putih tinta hitam lewat
 * utilitas qr-print, apa pun tema layar, agar pemindai andal.
 * Aksi per label (cetak satuan / unduh PNG) tidak ikut tercetak.
 */
export function QrLabel({
  label,
  actionsDisabled = false,
}: {
  label: QrLabelData;
  /** Nonaktifkan cetak satuan/unduh (mis. label contoh). */
  actionsDisabled?: boolean;
}) {
  const figureRef = useRef<HTMLElement>(null);

  const printSingle = () => {
    const figure = figureRef.current;
    if (!figure) return;
    figure.classList.add("qr-print-single");
    document.documentElement.dataset.printSingle = "1";
    const cleanup = () => {
      figure.classList.remove("qr-print-single");
      delete document.documentElement.dataset.printSingle;
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
    setTimeout(cleanup, 1000);
  };

  const downloadPng = () => {
    const svg = figureRef.current?.querySelector("svg");
    if (!svg) return;
    const size = 1024;
    const textHeight = 220;
    const xml = new XMLSerializer().serializeToString(svg);
    const svgUrl = URL.createObjectURL(
      new Blob([xml], { type: "image/svg+xml;charset=utf-8" }),
    );
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size + textHeight;
      const context = canvas.getContext("2d");
      if (!context) return;
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 64, 32, size - 128, size - 128);
      context.fillStyle = "#000000";
      context.textAlign = "center";
      context.font = "600 56px monospace";
      context.fillText(label.title, size / 2, size + 40, size - 80);
      context.font = "36px sans-serif";
      context.fillText(label.subtitle, size / 2, size + 100, size - 80);
      context.font = "30px monospace";
      context.fillText(`Kode manual: ${label.slug}`, size / 2, size + 160, size - 80);
      URL.revokeObjectURL(svgUrl);
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${label.slug}.png`;
        link.click();
        URL.revokeObjectURL(url);
      }, "image/png");
    };
    image.src = svgUrl;
  };

  return (
    <div className="flex flex-col gap-2">
      <figure
        ref={figureRef}
        data-qr-print
        className="qr-print flex flex-1 flex-col items-center gap-3 rounded-2xl border border-border p-5 text-center"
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
      <div className="flex gap-2 print:hidden">
        <button
          type="button"
          onClick={printSingle}
          disabled={actionsDisabled}
          className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[0.03] px-3 text-sm font-medium transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Printer aria-hidden className="h-4 w-4" />
          Cetak label ini
        </button>
        <button
          type="button"
          onClick={downloadPng}
          disabled={actionsDisabled}
          className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[0.03] px-3 text-sm font-medium transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download aria-hidden className="h-4 w-4" />
          Unduh PNG
        </button>
      </div>
    </div>
  );
}

export function PrintLabelsButton({
  count,
  disabled = false,
}: {
  count?: number;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      disabled={disabled}
      className="min-h-12 rounded-xl bg-primary px-6 font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 print:hidden"
    >
      {count !== undefined ? `Cetak ${count} label terfilter` : "Cetak label"}
    </button>
  );
}
