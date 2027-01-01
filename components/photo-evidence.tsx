"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Expand, ImageOff, X } from "lucide-react";
import {
  PHOTO_KIND_LABELS,
  ticketPhotoPath,
  type PhotoKind,
} from "@/lib/photo-proxy";
import { cn } from "@/lib/utils";

/**
 * Foto bukti in-app: thumbnail inline + lightbox modal di halaman yang
 * sama. Src selalu route proxy internal (/api/tickets/[kode]/photo),
 * jadi user tidak pernah keluar ke domain Supabase Storage.
 */
export function PhotoEvidence({
  ticketCode,
  kind,
  className,
  size = "default",
}: {
  ticketCode: string;
  kind: PhotoKind;
  className?: string;
  /**
   * "compact": thumbnail pendek h-40 object-contain untuk kartu admin
   * agar foto tidak terpotong/memakan ruang. Default (cek-tiket,
   * teknisi) tetap aspect-[16/10] object-cover.
   */
  size?: "default" | "compact";
}) {
  const compact = size === "compact";
  const label = PHOTO_KIND_LABELS[kind];
  const src = ticketPhotoPath(ticketCode, kind);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => setOpen(false), []);

  return (
    <figure className={className}>
      <div
        className={cn(
          "relative overflow-hidden rounded-xl border",
          compact
            ? "border-white/[0.08] bg-zinc-950/60"
            : "border-white/10 bg-white/[0.03]",
        )}
      >
        {failed ? (
          <div
            className={cn(
              "flex flex-col items-center justify-center gap-2 px-4 text-center text-sm text-muted-foreground",
              compact ? "h-40" : "aspect-[16/10]",
            )}
          >
            <ImageOff aria-hidden className="h-5 w-5" />
            Foto bukti belum bisa dimuat. Coba muat ulang halaman.
          </div>
        ) : (
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setOpen(true)}
            aria-label={`Lihat ${label.toLowerCase()} tiket ${ticketCode} lebih besar`}
            className="group block w-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-umb-emerald"
          >
            {!loaded ? (
              <span
                aria-hidden
                className={cn(
                  "block w-full animate-pulse bg-white/[0.05]",
                  compact ? "h-40" : "aspect-[16/10]",
                )}
              />
            ) : null}
            {/* Foto dari route proxy internal; ukuran asli tidak diketahui. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={label}
              loading="lazy"
              onLoad={() => setLoaded(true)}
              onError={() => setFailed(true)}
              className={cn(
                "w-full transition-opacity duration-200",
                compact
                  ? "h-40 object-contain"
                  : "aspect-[16/10] object-cover",
                loaded ? "opacity-100" : "absolute inset-0 opacity-0",
              )}
            />
          </button>
        )}
      </div>
      <figcaption className="mt-2 flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        {!failed ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex min-h-11 items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.03] px-3 text-xs font-medium transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-umb-emerald"
          >
            <Expand aria-hidden className="h-3.5 w-3.5" />
            Lihat foto
          </button>
        ) : null}
      </figcaption>
      {open ? (
        <PhotoLightbox
          src={src}
          label={label}
          ticketCode={ticketCode}
          onClose={close}
          returnFocusRef={triggerRef}
        />
      ) : null}
    </figure>
  );
}

function PhotoLightbox({
  src,
  label,
  ticketCode,
  onClose,
  returnFocusRef,
}: {
  src: string;
  label: string;
  ticketCode: string;
  onClose: () => void;
  returnFocusRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const trigger = returnFocusRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      trigger?.focus();
    };
  }, [onClose, returnFocusRef]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${label} tiket ${ticketCode}`}
      className="fixed inset-0 z-[80] flex flex-col bg-black/90 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <p className="min-w-0 text-sm">
          <span className="font-medium">{label}</span>{" "}
          <span className="ticket-code text-muted-foreground">{ticketCode}</span>
        </p>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Tutup foto"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/[0.16] bg-white/[0.05] transition-colors hover:bg-white/[0.12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-umb-emerald"
        >
          <X aria-hidden className="h-5 w-5" />
        </button>
      </div>
      <div
        className="flex min-h-0 flex-1 items-center justify-center px-4 pb-6 sm:px-6"
        onClick={(event) => event.stopPropagation()}
      >
        {failed ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <ImageOff aria-hidden className="h-5 w-5" />
            Foto belum bisa dimuat. Tutup lalu coba lagi.
          </p>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={label}
            onError={() => setFailed(true)}
            className="max-h-full max-w-full rounded-xl border border-white/10 object-contain"
          />
        )}
      </div>
    </div>,
    document.body,
  );
}
