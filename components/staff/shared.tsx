"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  AffectedCountBadge,
  PriorityBadge,
  StatusBadge,
  TriageBadge,
} from "@/components/ticket-badges";
import type { StaffTicket } from "@/db/staff";
import { cn } from "@/lib/utils";

export const staffInputClass =
  "min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground";
export const staffLabelClass = "text-xs font-semibold text-muted-foreground";

export function StaffShell({
  eyebrow,
  title,
  description,
  userName,
  roleLabel,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  userName: string;
  roleLabel: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  return (
    <main className="flex-1">
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="micro-label flex items-center gap-2 text-muted-foreground">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-umb-emerald" />
              {eyebrow}
            </p>
            <h1 className="mt-3 text-4xl font-semibold leading-[1.02] tracking-[-0.035em] md:text-5xl">
              {title}
            </h1>
            <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">
              {description}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4 text-sm">
            <p className="font-semibold">{userName}</p>
            <p className="text-muted-foreground">{roleLabel}</p>
            <button
              type="button"
              disabled={loggingOut}
              onClick={async () => {
                setLoggingOut(true);
                await fetch("/api/auth/logout", { method: "POST" }).catch(
                  () => null,
                );
                router.push("/login");
                router.refresh();
              }}
              className="mt-3 flex min-h-11 items-center rounded-xl border border-white/20 bg-white/[0.03] px-4 font-medium transition-colors hover:bg-accent disabled:opacity-50"
            >
              {loggingOut ? "Keluar..." : "Keluar"}
            </button>
          </div>
        </div>
        {children}
      </div>
    </main>
  );
}

export function HashTabs<T extends string>({
  tabs,
  active,
  onSelect,
  counts,
}: {
  tabs: readonly { id: T; label: string }[];
  active: T;
  onSelect: (id: T) => void;
  counts?: Partial<Record<T, number>>;
}) {
  return (
    <div
      role="tablist"
      aria-label="Tab halaman"
      className="mt-8 flex gap-2 overflow-x-auto pb-1"
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={active === tab.id}
          type="button"
          onClick={() => onSelect(tab.id)}
          className={cn(
            "flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors",
            active === tab.id
              ? "border-white/20 bg-white/[0.08] text-foreground"
              : "border-white/[0.08] bg-white/[0.03] text-muted-foreground hover:text-foreground",
          )}
        >
          {tab.label}
          {counts && counts[tab.id] !== undefined ? (
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              {counts[tab.id]}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

export function TicketMeta({ ticket }: { ticket: StaffTicket }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <StatusBadge status={ticket.status} />
      <PriorityBadge priority={ticket.priority} />
      <AffectedCountBadge count={ticket.affectedCount} />
      <TriageBadge triage={ticket.triageStatus} />
    </div>
  );
}

export function TicketSummary({ ticket }: { ticket: StaffTicket }) {
  return (
    <div>
      <p className="ticket-code text-lg font-semibold">{ticket.ticketCode}</p>
      <p className="mt-1 font-medium leading-snug">{ticket.title}</p>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {ticket.description}
      </p>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-muted-foreground">Lokasi</dt>
          <dd>
            {ticket.roomName} ({ticket.roomCode})
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Aset</dt>
          <dd className="ticket-code">{ticket.assetCode ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Terdampak</dt>
          <dd
            className={
              ticket.affectedCount >= 3
                ? "font-mono font-semibold tabular-nums text-status-selesai-foreground"
                : "font-mono tabular-nums"
            }
          >
            {ticket.affectedCount} orang
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Divisi</dt>
          <dd>{ticket.divisionName}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Kategori</dt>
          <dd>{ticket.categoryName}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Pelapor</dt>
          <dd>
            {ticket.reporterName}
            {ticket.reporterContact ? (
              <span className="block text-muted-foreground">
                {ticket.reporterContact}
              </span>
            ) : null}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Teknisi</dt>
          <dd>{ticket.assigneeName ?? "Belum ditetapkan"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Masuk</dt>
          <dd className="font-mono tabular-nums">
            {new Date(ticket.createdAt).toLocaleDateString("id-ID", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </dd>
        </div>
      </dl>
      {ticket.triageReason ? (
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          Triage: {ticket.triageReason}
          {ticket.triageSuggestedPriority
            ? ` Saran prioritas: ${ticket.triageSuggestedPriority}.`
            : ""}
        </p>
      ) : null}
      {ticket.photoUrl ? (
        <p className="mt-2 text-sm">
          <a
            href={ticket.photoUrl}
            target="_blank"
            rel="noreferrer"
            className="font-medium underline underline-offset-4"
          >
            Lihat foto bukti pelapor
          </a>
        </p>
      ) : null}
      {ticket.resolutionNote ? (
        <p className="mt-2 rounded-xl bg-muted p-3 text-sm leading-relaxed">
          Catatan penyelesaian: {ticket.resolutionNote}
        </p>
      ) : null}
      {ticket.resolutionPhotoUrl ? (
        <p className="mt-2 text-sm">
          <a
            href={ticket.resolutionPhotoUrl}
            target="_blank"
            rel="noreferrer"
            className="font-medium underline underline-offset-4"
          >
            Lihat foto bukti perbaikan
          </a>
        </p>
      ) : null}
    </div>
  );
}

export async function patchTicket(
  ticketId: string,
  form: FormData,
): Promise<string | null> {
  try {
    const response = await fetch(`/api/staff/tickets/${ticketId}`, {
      method: "PATCH",
      body: form,
    });
    if (response.ok) return null;
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    return payload?.error ?? "Perubahan belum bisa disimpan. Coba lagi.";
  } catch {
    return "Koneksi terputus. Periksa jaringan lalu coba lagi.";
  }
}
