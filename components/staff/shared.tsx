"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  AffectedCountBadge,
  PriorityBadge,
  StatusBadge,
  TriageBadge,
} from "@/components/ticket-badges";
import { PhotoEvidence } from "@/components/photo-evidence";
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
  variant = "default",
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  userName: string;
  roleLabel: string;
  /** "console": header ringkas padat untuk dashboard admin operasional. */
  variant?: "default" | "console";
  children: ReactNode;
}) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const logout = async () => {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.push("/login");
    router.refresh();
  };
  if (variant === "console") {
    return (
      <main className="flex-1 bg-[#09090B]">
        <div className="mx-auto w-full max-w-[80rem] px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
            <div className="min-w-0">
              <p className="micro-label hidden items-center gap-2 text-muted-foreground sm:flex">
                <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-umb-emerald" />
                {eyebrow}
              </p>
              <h1 className="truncate text-lg font-semibold tracking-[-0.02em] sm:mt-1 sm:text-2xl">
                {title}
              </h1>
              <p className="mt-0.5 hidden text-sm text-muted-foreground lg:block">
                {description}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <p className="max-w-[9rem] truncate text-xs text-muted-foreground sm:max-w-none sm:text-sm">
                <span className="font-semibold text-foreground">{userName}</span>
                {" · "}
                {roleLabel}
              </p>
              <button
                type="button"
                disabled={loggingOut}
                onClick={logout}
                className="flex h-10 items-center rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-white/[0.06] hover:text-foreground disabled:opacity-50"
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
              onClick={logout}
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
    <div className="flex flex-wrap items-center gap-1.5">
      <StatusBadge status={ticket.status} />
      <PriorityBadge priority={ticket.priority} />
      <AffectedCountBadge count={ticket.affectedCount} />
      <TriageBadge triage={ticket.triageStatus} />
    </div>
  );
}

export function TicketSummary({
  ticket,
  compactPhoto = false,
}: {
  ticket: StaffTicket;
  /** Thumbnail foto lebih pendek (kartu admin); teknisi tetap default. */
  compactPhoto?: boolean;
}) {
  const meta: [string, ReactNode][] = [
    ["Lokasi", `${ticket.roomName} (${ticket.roomCode})`],
    [
      "Aset",
      <span key="aset" className="ticket-code">
        {ticket.assetCode ?? "—"}
      </span>,
    ],
    ["Kategori", ticket.categoryName],
    ["Divisi", ticket.divisionName],
    [
      "Pelapor",
      <>
        {ticket.reporterName}
        {ticket.reporterContact ? (
          <span className="block break-all text-muted-foreground">
            {ticket.reporterContact}
          </span>
        ) : null}
      </>,
    ],
    [
      "Masuk",
      <span key="masuk" className="font-mono tabular-nums">
        {new Date(ticket.createdAt).toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}
      </span>,
    ],
    ["Teknisi", ticket.assigneeName ?? "Belum ditetapkan"],
    [
      "Terdampak",
      <span
        key="terdampak"
        className={
          ticket.affectedCount >= 3
            ? "font-mono font-semibold tabular-nums text-status-selesai-foreground"
            : "font-mono tabular-nums"
        }
      >
        {ticket.affectedCount} orang
      </span>,
    ],
  ];
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="ticket-code text-base font-semibold">{ticket.ticketCode}</p>
        <TicketMeta ticket={ticket} />
      </div>
      <p className="mt-2.5 font-medium leading-snug">{ticket.title}</p>
      <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
        {ticket.description}
      </p>
      {ticket.hasReportPhoto || ticket.hasResolutionPhoto ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {ticket.hasReportPhoto ? (
            <PhotoEvidence
              ticketCode={ticket.ticketCode}
              kind="report"
              size={compactPhoto ? "compact" : "default"}
            />
          ) : null}
          {ticket.hasResolutionPhoto ? (
            <PhotoEvidence
              ticketCode={ticket.ticketCode}
              kind="resolution"
              size={compactPhoto ? "compact" : "default"}
            />
          ) : null}
        </div>
      ) : null}
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/[0.08] pt-3 text-sm xl:grid-cols-4">
        {meta.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 break-words font-medium leading-snug">{value}</dd>
          </div>
        ))}
      </dl>
      {ticket.triageReason ? (
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          Triage: {ticket.triageReason}
          {ticket.triageSuggestedPriority
            ? ` Saran prioritas: ${ticket.triageSuggestedPriority}.`
            : ""}
        </p>
      ) : null}
      {ticket.resolutionNote ? (
        <p className="mt-3 rounded-xl bg-muted p-3 text-sm leading-relaxed">
          Catatan penyelesaian: {ticket.resolutionNote}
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
