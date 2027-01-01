"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  HASH_SECTIONS,
  TECHNICIAN_STATUS_BY_HASH,
  type HashId,
} from "@/config/navigation";
import type { StaffTicket } from "@/db/staff";
import { useHashRoute } from "@/hooks/use-hash-route";
import {
  TICKET_PRIORITIES,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
  type TicketPriority,
  type TicketStatus,
} from "@/types/domain";
import {
  HashTabs,
  patchTicket,
  staffInputClass,
  staffLabelClass,
  TicketMeta,
  TicketSummary,
} from "./shared";

type TechnicianHash = HashId<"technician">;

const NEXT_ACTIONS: Partial<Record<TicketStatus, TicketStatus[]>> = {
  MENUNGGU: ["DIPROSES", "MENUNGGU_SPAREPART"],
  DIPROSES: ["MENUNGGU_SPAREPART", "SELESAI"],
  MENUNGGU_SPAREPART: ["DIPROSES", "SELESAI"],
};

function TicketActionCard({
  ticket,
  canAct,
}: {
  ticket: StaffTicket;
  canAct: boolean;
}) {
  const router = useRouter();
  const actions = NEXT_ACTIONS[ticket.status] ?? [];
  const [status, setStatus] = useState<TicketStatus>(
    actions[0] ?? ticket.status,
  );
  const [note, setNote] = useState(ticket.resolutionNote ?? "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  return (
    <article className="rounded-2xl border border-border bg-card p-5 text-card-foreground">
      <TicketSummary ticket={ticket} />
      <TicketMeta ticket={ticket} />
      {canAct && actions.length > 0 ? (
        <form
          className="mt-5 space-y-4 border-t border-white/[0.08] pt-5"
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            setError(null);
            const form = new FormData();
            form.set("status", status);
            form.set("resolutionNote", note);
            if (photo) form.set("resolutionPhoto", photo);
            const failure = await patchTicket(ticket.id, form);
            setBusy(false);
            if (failure) setError(failure);
            else {
              setDone(true);
              router.refresh();
            }
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`status-${ticket.id}`} className={staffLabelClass}>
                Ubah status
              </label>
              <select
                id={`status-${ticket.id}`}
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as TicketStatus)
                }
                className={`${staffInputClass} mt-1`}
              >
                {actions.map((action) => (
                  <option key={action} value={action}>
                    {TICKET_STATUS_LABELS[action]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`foto-${ticket.id}`} className={staffLabelClass}>
                Foto bukti perbaikan (opsional)
              </label>
              <input
                id={`foto-${ticket.id}`}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) =>
                  setPhoto(event.target.files?.[0] ?? null)
                }
                className="mt-1 flex min-h-11 w-full items-center rounded-xl border border-input bg-background px-3 py-1 text-sm file:mr-3 file:min-h-9 file:rounded-xl file:border-0 file:bg-secondary file:px-3 file:font-semibold file:text-secondary-foreground"
              />
            </div>
          </div>
          <div>
            <label htmlFor={`catatan-${ticket.id}`} className={staffLabelClass}>
              Catatan penyelesaian
              {status === "SELESAI" ? " (wajib untuk selesai)" : ""}
            </label>
            <textarea
              id={`catatan-${ticket.id}`}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              placeholder="Apa yang diperbaiki, komponen yang diganti, hasil pengujian."
              className="mt-1 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
          </div>
          {error ? (
            <p role="alert" className="text-sm font-semibold text-destructive">
              {error}
            </p>
          ) : null}
          {done ? (
            <p role="status" className="text-sm font-medium">
              Tersimpan. Timeline publik sudah diperbarui.
            </p>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            className="min-h-11 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {busy ? "Menyimpan..." : "Simpan perubahan"}
          </button>
        </form>
      ) : null}
    </article>
  );
}

export function TechnicianWorkspace({
  tickets,
  divisions,
  userDivisionId,
  isAdmin,
}: {
  tickets: StaffTicket[];
  divisions: { id: string; name: string }[];
  userDivisionId: string | null;
  isAdmin: boolean;
}) {
  const { activeHash, selectHash } = useHashRoute("technician", "menunggu");
  const [divisionFilter, setDivisionFilter] = useState<string>(
    isAdmin ? "semua" : (userDivisionId ?? "semua"),
  );
  const [priorityFilter, setPriorityFilter] = useState<string>("semua");

  const counts = useMemo(() => {
    const result: Partial<Record<TechnicianHash, number>> = {};
    for (const tab of HASH_SECTIONS.technician) {
      const status = TECHNICIAN_STATUS_BY_HASH[tab.id];
      result[tab.id] = tickets.filter(
        (ticket) =>
          ticket.status === status &&
          (divisionFilter === "semua" ||
            ticket.divisionId === divisionFilter) &&
          (priorityFilter === "semua" ||
            ticket.priority === priorityFilter),
      ).length;
    }
    return result;
  }, [tickets, divisionFilter, priorityFilter]);

  const activeStatus = TECHNICIAN_STATUS_BY_HASH[activeHash];
  const visible = tickets.filter(
    (ticket) =>
      ticket.status === activeStatus &&
      (divisionFilter === "semua" || ticket.divisionId === divisionFilter) &&
      (priorityFilter === "semua" || ticket.priority === priorityFilter),
  );

  return (
    <section>
      <HashTabs
        tabs={HASH_SECTIONS.technician}
        active={activeHash}
        onSelect={selectHash}
        counts={counts}
      />
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="filter-divisi" className={staffLabelClass}>
            Divisi
          </label>
          <select
            id="filter-divisi"
            value={divisionFilter}
            onChange={(event) => setDivisionFilter(event.target.value)}
            className={`${staffInputClass} mt-1`}
          >
            <option value="semua">Semua divisi</option>
            {divisions.map((division) => (
              <option key={division.id} value={division.id}>
                {division.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="filter-prioritas" className={staffLabelClass}>
            Prioritas
          </label>
          <select
            id="filter-prioritas"
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
            className={`${staffInputClass} mt-1`}
          >
            <option value="semua">Semua prioritas</option>
            {TICKET_PRIORITIES.map((priority: TicketPriority) => (
              <option key={priority} value={priority}>
                {TICKET_PRIORITY_LABELS[priority]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-6 space-y-4">
        {visible.length === 0 ? (
          <p className="rounded-2xl border border-border bg-card p-6 text-muted-foreground">
            Tidak ada tiket {TICKET_STATUS_LABELS[activeStatus].toLowerCase()}{" "}
            pada filter ini.
          </p>
        ) : (
          visible.map((ticket) => (
            <TicketActionCard
              key={ticket.id}
              ticket={ticket}
              canAct={isAdmin || ticket.divisionId === userDivisionId}
            />
          ))
        )}
      </div>
    </section>
  );
}
