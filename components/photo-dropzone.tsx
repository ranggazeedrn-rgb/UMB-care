"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ImageUp, X } from "lucide-react";
import { cn } from "@/lib/utils";

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Dropzone foto kustom Bahasa Indonesia: ketuk untuk memilih dari galeri,
 * seret-letakkan di desktop, atau tombol kamera (capture environment)
 * tanpa memaksa kamera saja. Validasi tipe/ukuran dilakukan pemanggil
 * lewat onChange yang sama seperti input file lama.
 */
export function PhotoDropzone({
  id,
  file,
  onChange,
  error,
  describedBy,
}: {
  id: string;
  file: File | null;
  onChange: (file: File | null) => void;
  error?: string;
  describedBy?: string;
}) {
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const timer = setTimeout(() => setPreviewUrl(url), 0);
    return () => {
      clearTimeout(timer);
      URL.revokeObjectURL(url);
    };
  }, [file]);
  const shownPreview = file ? previewUrl : null;

  const pick = (list: FileList | null) => onChange(list?.[0] ?? null);

  return (
    <div>
      <input
        ref={galleryRef}
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        onChange={(event) => {
          pick(event.target.files);
          event.target.value = "";
        }}
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          pick(event.target.files);
          event.target.value = "";
        }}
      />
      {file && shownPreview ? (
        <div className="flex items-center gap-4 rounded-2xl border border-white/[0.12] bg-white/[0.03] p-4">
          {/* Pratinjau lokal dari berkas pelapor, bukan aset server. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={shownPreview}
            alt="Pratinjau foto bukti yang dipilih"
            className="h-16 w-16 shrink-0 rounded-xl object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{file.name}</p>
            <p className="ticket-code mt-0.5 text-xs text-muted-foreground">
              {formatSize(file.size)}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => galleryRef.current?.click()}
                className="flex min-h-11 items-center rounded-xl border border-white/20 bg-white/[0.03] px-3 text-sm font-medium transition-colors hover:bg-accent"
              >
                Ganti foto
              </button>
              <button
                type="button"
                onClick={() => onChange(null)}
                className="flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-destructive transition-colors hover:bg-accent"
              >
                <X aria-hidden className="h-4 w-4" />
                Hapus foto
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            pick(event.dataTransfer.files);
          }}
          className={cn(
            "rounded-2xl border border-dashed p-5 text-center transition-colors",
            dragging
              ? "border-umb-emerald/70 bg-status-selesai-soft"
              : "border-white/[0.2] bg-white/[0.02]",
          )}
        >
          <ImageUp aria-hidden className="mx-auto h-8 w-8 text-umb-emerald" />
          <button
            type="button"
            onClick={() => galleryRef.current?.click()}
            aria-describedby={describedBy}
            className="mt-3 flex min-h-11 w-full items-center justify-center rounded-xl px-4 text-sm font-semibold text-foreground underline-offset-4 hover:underline"
          >
            Ketuk untuk unggah foto atau seret ke sini
          </button>
          <p className="ticket-code text-xs text-muted-foreground">
            JPG, PNG, WebP • Maks. 5 MB
          </p>
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            className="mx-auto mt-3 flex min-h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/[0.03] px-4 text-sm font-medium transition-colors hover:bg-accent"
          >
            <Camera aria-hidden className="h-4 w-4" />
            Ambil foto dengan kamera
          </button>
        </div>
      )}
    </div>
  );
}
