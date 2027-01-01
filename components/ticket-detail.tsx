"use client";

import { useState, type FormEvent } from "react";
import { Check, Copy, Star } from "lucide-react";
import {
  AffectedCountBadge,
  PriorityBadge,
  StatusBadge,
} from "@/components/ticket-badges";
import { HASH_SECTIONS } from "@/config/navigation";
import type { PublicTicket } from "@/db/reports";
import { canSubmitFeedback } from "@/lib/ticket-view";
import { formatDateTime } from "@/lib/format";
import { useHashRoute } from "@/hooks/use-hash-route";
import {
  TICKET_STATUS_DESCRIPTIONS,
  TICKET_STATUS_LABELS,
} from "@/types/domain";
import { cn } from "@/lib/utils";

function CopyCodeButton({ code }: { code: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setState("copied");
    } catch {
      // Fallback: pilih teks kode agar bisa disalin manual.
      const selection = window.getSelection();
      const element = document.getElementById("kode-tiket-detail");
      if (selection && element) {
        const range = document.createRange();
        range.selectNodeContents(element);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      setState("failed");
    }
  };

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={copy}
        className="flex min-h-11 items-center gap-2 rounded-xl border border-border px-3 text-sm font-semibold transition-colors hover:bg-accent hover:text-accent-foreground"
      >
        {state === "copied" ? (
          <Check aria-hidden className="h-4 w-4" />
        ) : (
          <Copy aria-hidden className="h-4 w-4" />
        )}
        Salin kode
      </button>
      <span role="status" className="text-sm text-muted-foreground">
        {state === "copied"
          ? "Kode tersalin."
          : state === "failed"
            ? "Kode terpilih, salin secara manual."
            : ""}
      </span>
    </span>
  );
}

function DetailRows({ ticket }: { ticket: PublicTicket }) {
  const rows: [string, string][] = [
    ["Kategori", ticket.categoryName],
    ["Divisi penanggung jawab", ticket.divisionName],
    ["Lokasi", `${ticket.roomName} (${ticket.roomCode}), ${ticket.buildingName}`],
    [
      "Aset",
      ticket.assetCode
        ? `${ticket.assetCode}${ticket.assetName ? ` · ${ticket.assetName}` : ""}`
        : "Keluhan umum ruangan",
    ],
    ["Terdampak", `${ticket.affectedCount} orang`],
    ["Dibuat", formatDateTime(ticket.createdAt)],
    ["Terakhir diperbarui", formatDateTime(ticket.updatedAt)],
  ];
  if (ticket.resolvedAt) {
    rows.push(["Selesai", formatDateTime(ticket.resolvedAt)]);
  }

  return (
    <div>
      <h2 className="text-2xl font-semibold leading-tight">{ticket.title}</h2>
      <p className="mt-3 max-w-2xl whitespace-pre-wrap leading-relaxed text-muted-foreground">
        {ticket.description}
      </p>
      <dl className="mt-8">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="grid gap-1 border-t border-border py-4 last:border-b sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] sm:gap-8"
          >
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {ticket.photoUrl ? (
        <figure className="mt-8">
          {/* Foto bukti dari storage eksternal; ukurannya tidak diketahui di muka. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ticket.photoUrl}
            alt="Foto bukti laporan"
            className="max-h-[32rem] w-full rounded-2xl border border-border object-contain"
          />
          <figcaption className="mt-2 text-sm text-muted-foreground">
            Foto bukti dari pelapor.
          </figcaption>
        </figure>
      ) : null}
      {ticket.resolutionNote || ticket.resolutionPhotoUrl ? (
        <div className="mt-8 rounded-2xl border border-border bg-card p-5 text-card-foreground">
          <h3 className="text-xl font-semibold">Hasil perbaikan</h3>
          {ticket.resolutionNote ? (
            <p className="mt-2 whitespace-pre-wrap leading-relaxed text-muted-foreground">
              {ticket.resolutionNote}
            </p>
          ) : null}
          {ticket.resolutionPhotoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={ticket.resolutionPhotoUrl}
              alt="Foto hasil perbaikan"
              className="mt-4 max-h-[32rem] w-full rounded-2xl border border-border object-contain"
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function Timeline({ ticket }: { ticket: PublicTicket }) {
  if (ticket.logs.length === 0) {
    return (
      <p className="leading-relaxed text-muted-foreground">
        Belum ada riwayat perubahan status untuk tiket ini.
      </p>
    );
  }
  return (
    <ol className="relative ml-2 border-l border-border">
      {ticket.logs.map((log, index) => (
        <li key={`${log.createdAt}-${index}`} className="relative pb-8 pl-8 last:pb-0">
          <span
            aria-hidden
            className={cn(
              "absolute -left-px top-1.5 h-3 w-3 -translate-x-1/2 rounded-full border-2 border-background",
              index === ticket.logs.length - 1 ? "bg-umb-emerald" : "bg-muted-foreground",
            )}
          />
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={log.newStatus} />
            <time dateTime={log.createdAt} className="text-sm text-muted-foreground">
              {formatDateTime(log.createdAt)}
            </time>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {log.previousStatus
              ? `${TICKET_STATUS_LABELS[log.previousStatus]} menjadi ${TICKET_STATUS_LABELS[log.newStatus].toLowerCase()} oleh ${log.actorName}.`
              : `Tiket dibuat oleh ${log.actorName}.`}
          </p>
          {log.note ? (
            <p className="mt-2 max-w-2xl whitespace-pre-wrap leading-relaxed">{log.note}</p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

function Feedback({ ticket }: { ticket: PublicTicket }) {
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (ticket.rating !== null || done) {
    const shownRating = ticket.rating ?? rating;
    return (
      <div>
        <h2 className="text-2xl font-semibold">Umpan balik terkirim</h2>
        <p className="mt-3 flex items-center gap-1" aria-label={`Penilaian ${shownRating} dari 5`}>
          {[1, 2, 3, 4, 5].map((value) => (
            <Star
              key={value}
              aria-hidden
              className={cn(
                "h-6 w-6",
                value <= shownRating ? "fill-umb-gold text-umb-gold" : "text-muted-foreground",
              )}
            />
          ))}
          <span className="ticket-code ml-2 font-semibold">{shownRating}/5</span>
        </p>
        {(ticket.feedback || feedback) && (
          <p className="mt-3 max-w-2xl whitespace-pre-wrap leading-relaxed text-muted-foreground">
            {ticket.feedback ?? feedback}
          </p>
        )}
        <p className="mt-4 text-sm text-muted-foreground">
          Terima kasih. Penilaian membantu divisi memperbaiki layanan.
        </p>
      </div>
    );
  }

  if (!canSubmitFeedback(ticket)) {
    return (
      <div>
        <h2 className="text-2xl font-semibold">Umpan balik belum dibuka</h2>
        <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">
          Penilaian bisa diberikan setelah status tiket selesai. Status saat ini{" "}
          {TICKET_STATUS_LABELS[ticket.status].toLowerCase()}:{" "}
          {TICKET_STATUS_DESCRIPTIONS[ticket.status]}
        </p>
      </div>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (rating < 1 || rating > 5) {
      setError("Pilih penilaian bintang 1 sampai 5 dulu.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/cek-tiket/${encodeURIComponent(ticket.ticketCode)}/feedback`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rating, feedback }),
        },
      );
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        setError(payload?.error ?? "Umpan balik belum bisa dikirim. Coba lagi.");
        return;
      }
      setDone(true);
    } catch {
      setError("Koneksi terputus saat mengirim umpan balik. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <h2 className="text-2xl font-semibold">Nilai hasil perbaikan</h2>
      <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">
        Perbaikan sudah selesai. Beri penilaian 1 sampai 5 dan ulasan singkat bila
        ada yang perlu disampaikan ke divisi {ticket.divisionName}.
      </p>
      <fieldset className="mt-6">
        <legend className="text-sm font-semibold">Penilaian</legend>
        <div className="mt-2 flex gap-1" role="radiogroup" aria-label="Penilaian bintang">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={rating === value}
              aria-label={`${value} dari 5`}
              onClick={() => {
                setRating(value);
                setError(null);
              }}
              className="flex h-12 w-12 items-center justify-center rounded-xl transition-colors hover:bg-accent"
            >
              <Star
                aria-hidden
                className={cn(
                  "h-7 w-7",
                  value <= rating ? "fill-umb-gold text-umb-gold" : "text-muted-foreground",
                )}
              />
            </button>
          ))}
        </div>
      </fieldset>
      <div className="mt-6 max-w-2xl">
        <label htmlFor="ulasan" className="text-sm font-semibold">
          Ulasan <span className="font-normal text-muted-foreground">(opsional)</span>
        </label>
        <textarea
          id="ulasan"
          value={feedback}
          onChange={(event) => setFeedback(event.target.value)}
          rows={4}
          maxLength={1000}
          placeholder="Contoh: PC sudah menyala normal, terima kasih."
          className="mt-2 w-full rounded-xl border border-input bg-background px-3 py-3 text-base text-foreground placeholder:text-muted-foreground"
        />
      </div>
      {error ? (
        <p role="alert" className="mt-4 text-sm font-semibold text-destructive">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={submitting}
        className="mt-6 min-h-12 rounded-xl bg-primary px-6 font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting ? "Mengirim umpan balik..." : "Kirim umpan balik"}
      </button>
    </form>
  );
}

export function TicketDetail({ ticket }: { ticket: PublicTicket }) {
  const { activeHash, selectHash } = useHashRoute("ticketDetail", "detail");

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <h1
          id="kode-tiket-detail"
          className="ticket-code break-all text-4xl font-semibold leading-tight sm:text-5xl"
        >
          {ticket.ticketCode}
        </h1>
        <CopyCodeButton code={ticket.ticketCode} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <StatusBadge status={ticket.status} />
        <PriorityBadge priority={ticket.priority} />
        <AffectedCountBadge count={ticket.affectedCount} />
        <span className="text-sm text-muted-foreground">
          {TICKET_STATUS_DESCRIPTIONS[ticket.status]}
        </span>
      </div>

      <div
        role="tablist"
        aria-label="Bagian detail tiket"
        className="mt-10 flex gap-1 overflow-x-auto border-b border-border"
      >
        {HASH_SECTIONS.ticketDetail.map((section) => {
          const active = activeHash === section.id;
          return (
            <button
              key={section.id}
              type="button"
              role="tab"
              id={`tab-${section.id}`}
              aria-selected={active}
              aria-controls={`panel-${section.id}`}
              onClick={() => selectHash(section.id)}
              className={cn(
                "flex min-h-12 shrink-0 items-center rounded-t-xl px-4 text-sm transition-colors hover:bg-accent hover:text-accent-foreground",
                active
                  ? "font-semibold text-foreground underline decoration-umb-emerald decoration-2 underline-offset-8"
                  : "text-muted-foreground",
              )}
            >
              {section.label}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`panel-${activeHash}`}
        aria-labelledby={`tab-${activeHash}`}
        className="py-8"
      >
        {activeHash === "detail" ? <DetailRows ticket={ticket} /> : null}
        {activeHash === "timeline" ? <Timeline ticket={ticket} /> : null}
        {activeHash === "feedback" ? <Feedback ticket={ticket} /> : null}
      </div>
    </div>
  );
}
