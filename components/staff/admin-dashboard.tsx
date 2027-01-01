"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { QrLabelGrid } from "@/components/qr-label-grid";
import { HASH_SECTIONS, type HashId } from "@/config/navigation";
import type {
  AdminSummary,
  MasterData,
  StaffTicket,
  TechnicianOption,
} from "@/db/staff";
import type { QrMasterData } from "@/db/reports";
import { useHashRoute } from "@/hooks/use-hash-route";
import {
  ASSET_STATUSES,
  ASSET_STATUS_LABELS,
  ASSET_TYPES,
  ASSET_TYPE_LABELS,
  ROOM_TYPES,
  ROOM_TYPE_LABELS,
  TICKET_PRIORITIES,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUSES,
  TICKET_STATUS_LABELS,
  TRIAGE_STATUSES,
  TRIAGE_STATUS_LABELS,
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

type AdminHash = HashId<"admin">;

function KpiCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="glass-panel rounded-2xl p-5">
      <p className="micro-label text-muted-foreground">{label}</p>
      <p className="mt-2 font-mono text-4xl font-semibold tabular-nums">{value}</p>
      {hint ? <p className="mt-1 text-sm text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function BarRows({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; total: number }[];
}) {
  const max = Math.max(1, ...rows.map((row) => row.total));
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <h3 className="font-semibold">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Belum ada data tiket.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((row) => (
            <li key={row.label}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span>{row.label}</span>
                <span className="font-mono tabular-nums">{row.total}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-umb-emerald"
                  style={{ width: `${Math.round((row.total / max) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SummaryTab({ summary }: { summary: AdminSummary }) {
  return (
    <div className="mt-6 space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Total tiket" value={String(summary.total)} />
        <KpiCard label="Selesai" value={String(summary.selesai)} />
        <KpiCard
          label="Diproses"
          value={String(summary.diproses)}
          hint={`Menunggu ${summary.menunggu} · Ditolak ${summary.ditolak}`}
        />
        <KpiCard
          label="Rata-rata MTTR"
          value={
            summary.mttrHours === null
              ? "—"
              : `${summary.mttrHours.toFixed(1)} jam`
          }
          hint="Dari tiket masuk sampai selesai"
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <BarRows
          title="Tiket per bulan (6 bulan terakhir berdata)"
          rows={summary.perMonth.map((row) => ({
            label: row.month,
            total: row.total,
          }))}
        />
        <BarRows
          title="Tiket per divisi"
          rows={summary.perDivision.map((row) => ({
            label: row.divisionName,
            total: row.total,
          }))}
        />
        <BarRows
          title="Ruangan paling sering dilaporkan"
          rows={summary.topRooms.map((row) => ({
            label: `${row.roomName} (${row.roomCode})`,
            total: row.total,
          }))}
        />
        <BarRows
          title="Aset/PC paling sering dilaporkan"
          rows={summary.topAssets.map((row) => ({
            label: `${row.assetCode} · ${row.assetName}`,
            total: row.total,
          }))}
        />
      </div>
    </div>
  );
}

function AdminTicketCard({
  ticket,
  divisions,
  technicians,
}: {
  ticket: StaffTicket;
  divisions: { id: string; name: string }[];
  technicians: TechnicianOption[];
}) {
  const router = useRouter();
  const [assignedTo, setAssignedTo] = useState(ticket.assignedTo ?? "");
  const [priority, setPriority] = useState<TicketPriority>(ticket.priority);
  const [divisionId, setDivisionId] = useState(ticket.divisionId);
  const [status, setStatus] = useState<TicketStatus>(ticket.status);
  const [note, setNote] = useState(ticket.resolutionNote ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  return (
    <article className="rounded-2xl border border-border bg-card p-5 text-card-foreground">
      <TicketSummary ticket={ticket} />
      <TicketMeta ticket={ticket} />
      <form
        className="mt-5 space-y-4 border-t border-white/[0.08] pt-5"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError(null);
          const form = new FormData();
          form.set("status", status);
          form.set("resolutionNote", note);
          form.set("assignedTo", assignedTo);
          form.set("priority", priority);
          form.set("divisionId", divisionId);
          const failure = await patchTicket(ticket.id, form);
          setBusy(false);
          if (failure) setError(failure);
          else {
            setDone(true);
            router.refresh();
          }
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor={`adm-status-${ticket.id}`} className={staffLabelClass}>
              Keputusan/status
            </label>
            <select
              id={`adm-status-${ticket.id}`}
              value={status}
              onChange={(event) => setStatus(event.target.value as TicketStatus)}
              className={`${staffInputClass} mt-1`}
            >
              {TICKET_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {TICKET_STATUS_LABELS[value]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`adm-teknisi-${ticket.id}`} className={staffLabelClass}>
              Assign teknisi
            </label>
            <select
              id={`adm-teknisi-${ticket.id}`}
              value={assignedTo}
              onChange={(event) => setAssignedTo(event.target.value)}
              className={`${staffInputClass} mt-1`}
            >
              <option value="">Belum ditetapkan</option>
              {technicians.map((technician) => (
                <option key={technician.id} value={technician.id}>
                  {technician.fullName}
                  {technician.divisionName ? ` · ${technician.divisionName}` : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`adm-prioritas-${ticket.id}`} className={staffLabelClass}>
              Eskalasi prioritas
            </label>
            <select
              id={`adm-prioritas-${ticket.id}`}
              value={priority}
              onChange={(event) =>
                setPriority(event.target.value as TicketPriority)
              }
              className={`${staffInputClass} mt-1`}
            >
              {TICKET_PRIORITIES.map((value) => (
                <option key={value} value={value}>
                  {TICKET_PRIORITY_LABELS[value]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`adm-divisi-${ticket.id}`} className={staffLabelClass}>
              Eskalasi divisi
            </label>
            <select
              id={`adm-divisi-${ticket.id}`}
              value={divisionId}
              onChange={(event) => setDivisionId(event.target.value)}
              className={`${staffInputClass} mt-1`}
            >
              {divisions.map((division) => (
                <option key={division.id} value={division.id}>
                  {division.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor={`adm-catatan-${ticket.id}`} className={staffLabelClass}>
            Catatan penyelesaian / alasan penolakan
          </label>
          <textarea
            id={`adm-catatan-${ticket.id}`}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={2}
            className="mt-1 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground"
          />
        </div>
        {error ? (
          <p role="alert" className="text-sm font-semibold text-destructive">
            {error}
          </p>
        ) : null}
        {done ? (
          <p role="status" className="text-sm font-medium">
            Tersimpan dan tercatat di timeline.
          </p>
        ) : null}
        <button
          type="submit"
          disabled={busy}
          className="min-h-11 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {busy ? "Menyimpan..." : "Simpan keputusan"}
        </button>
      </form>
    </article>
  );
}

function TicketsTab({
  tickets,
  divisions,
  technicians,
}: {
  tickets: StaffTicket[];
  divisions: { id: string; name: string }[];
  technicians: TechnicianOption[];
}) {
  const [status, setStatus] = useState("semua");
  const [divisionId, setDivisionId] = useState("semua");
  const [priority, setPriority] = useState("semua");
  const [triage, setTriage] = useState("semua");
  const visible = tickets.filter(
    (ticket) =>
      (status === "semua" || ticket.status === status) &&
      (divisionId === "semua" || ticket.divisionId === divisionId) &&
      (priority === "semua" || ticket.priority === priority) &&
      (triage === "semua" ||
        (triage === "belum" ? ticket.triageStatus === null : ticket.triageStatus === triage)),
  );
  const filters: {
    id: string;
    label: string;
    value: string;
    set: (value: string) => void;
    options: { value: string; label: string }[];
  }[] = [
    {
      id: "adm-filter-status",
      label: "Status",
      value: status,
      set: setStatus,
      options: [
        { value: "semua", label: "Semua status" },
        ...TICKET_STATUSES.map((value) => ({
          value,
          label: TICKET_STATUS_LABELS[value],
        })),
      ],
    },
    {
      id: "adm-filter-divisi",
      label: "Divisi",
      value: divisionId,
      set: setDivisionId,
      options: [
        { value: "semua", label: "Semua divisi" },
        ...divisions.map((division) => ({
          value: division.id,
          label: division.name,
        })),
      ],
    },
    {
      id: "adm-filter-prioritas",
      label: "Prioritas",
      value: priority,
      set: setPriority,
      options: [
        { value: "semua", label: "Semua prioritas" },
        ...TICKET_PRIORITIES.map((value) => ({
          value,
          label: TICKET_PRIORITY_LABELS[value],
        })),
      ],
    },
    {
      id: "adm-filter-triage",
      label: "Triage",
      value: triage,
      set: setTriage,
      options: [
        { value: "semua", label: "Semua triage" },
        ...TRIAGE_STATUSES.map((value) => ({
          value,
          label: TRIAGE_STATUS_LABELS[value],
        })),
        { value: "belum", label: "Belum dinilai" },
      ],
    },
  ];
  return (
    <div className="mt-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {filters.map((filter) => (
          <div key={filter.id}>
            <label htmlFor={filter.id} className={staffLabelClass}>
              {filter.label}
            </label>
            <select
              id={filter.id}
              value={filter.value}
              onChange={(event) => filter.set(event.target.value)}
              className={`${staffInputClass} mt-1`}
            >
              {filter.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        Menampilkan{" "}
        <span className="font-mono tabular-nums">{visible.length}</span> tiket.
        Triage hanya label bantu; keputusan diproses/ditolak tetap manual.
      </p>
      <div className="mt-4 space-y-4">
        {visible.length === 0 ? (
          <p className="rounded-2xl border border-border bg-card p-6 text-muted-foreground">
            Tidak ada tiket pada filter ini.
          </p>
        ) : (
          visible.map((ticket) => (
            <AdminTicketCard
              key={ticket.id}
              ticket={ticket}
              divisions={divisions}
              technicians={technicians}
            />
          ))
        )}
      </div>
    </div>
  );
}

async function mutateMaster(
  entity: string,
  action: string,
  payload: Record<string, unknown>,
): Promise<string | null> {
  try {
    const response = await fetch("/api/admin/master", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity, action, payload }),
    });
    if (response.ok) return null;
    const body = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    return body?.error ?? "Master data belum bisa disimpan.";
  } catch {
    return "Koneksi terputus. Periksa jaringan lalu coba lagi.";
  }
}

function MasterForm({
  title,
  children,
  onSubmit,
}: {
  title: string;
  children: ReactNode;
  onSubmit: () => Promise<string | null>;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  return (
    <form
      className="rounded-2xl border border-border bg-card p-5"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        const failure = await onSubmit();
        setBusy(false);
        setMessage(failure ?? "Tersimpan.");
        if (!failure) router.refresh();
      }}
    >
      <h3 className="font-semibold">{title}</h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
      {message ? (
        <p role="status" className="mt-3 text-sm font-medium">
          {message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={busy}
        className="mt-4 min-h-11 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {busy ? "Menyimpan..." : "Simpan"}
      </button>
    </form>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
  required = true,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className={staffLabelClass}>
        {label}
      </label>
      <input
        id={id}
        value={value}
        required={required}
        onChange={(event) => onChange(event.target.value)}
        className={`${staffInputClass} mt-1`}
      />
    </div>
  );
}

function SelectField({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div>
      <label htmlFor={id} className={staffLabelClass}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${staffInputClass} mt-1`}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function DeleteButton({
  label,
  onDelete,
}: {
  label: string;
  onDelete: () => Promise<string | null>;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        className="min-h-11 rounded-xl border border-white/20 bg-white/[0.03] px-3 text-sm font-medium hover:bg-accent"
        onClick={async () => {
          if (!window.confirm(`Hapus ${label}?`)) return;
          const failure = await onDelete();
          setMessage(failure ?? "Terhapus.");
          if (!failure) router.refresh();
        }}
      >
        Hapus
      </button>
      {message ? <span className="text-sm">{message}</span> : null}
    </span>
  );
}

function RoomsTab({ master }: { master: MasterData }) {
  const [buildingId, setBuildingId] = useState(master.buildings[0]?.id ?? "");
  const [room, setRoom] = useState({
    code: "",
    name: "",
    floor: "1",
    roomType: "UMUM",
    qrCodeSlug: "",
  });
  const [building, setBuilding] = useState({ code: "", name: "", floors: "1" });
  const [editRoomId, setEditRoomId] = useState("");
  const selectedRoom = master.rooms.find((row) => row.id === editRoomId);
  const [editRoom, setEditRoom] = useState<Record<string, string>>({});
  const editValues = {
    buildingId: editRoom.buildingId ?? selectedRoom?.buildingId ?? "",
    code: editRoom.code ?? selectedRoom?.code ?? "",
    name: editRoom.name ?? selectedRoom?.name ?? "",
    floor: editRoom.floor ?? String(selectedRoom?.floor ?? 1),
    roomType: editRoom.roomType ?? selectedRoom?.roomType ?? "UMUM",
    qrCodeSlug: editRoom.qrCodeSlug ?? selectedRoom?.qrCodeSlug ?? "",
    isActive: editRoom.isActive ?? String(selectedRoom?.isActive ?? true),
  };

  return (
    <div className="mt-6 space-y-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <MasterForm
          title="Tambah gedung"
          onSubmit={() =>
            mutateMaster("building", "create", {
              ...building,
              floors: Number(building.floors),
            })
          }
        >
          <TextField id="gedung-kode" label="Kode gedung" value={building.code} onChange={(code) => setBuilding({ ...building, code })} />
          <TextField id="gedung-nama" label="Nama gedung" value={building.name} onChange={(name) => setBuilding({ ...building, name })} />
          <TextField id="gedung-lantai" label="Jumlah lantai" value={building.floors} onChange={(floors) => setBuilding({ ...building, floors })} />
        </MasterForm>
        <MasterForm
          title="Tambah ruangan / area umum"
          onSubmit={() =>
            mutateMaster("room", "create", {
              ...room,
              buildingId,
              floor: Number(room.floor),
            })
          }
        >
          <SelectField id="ruang-gedung" label="Gedung" value={buildingId} onChange={setBuildingId} options={master.buildings.map((row) => ({ value: row.id, label: `${row.name} (${row.code})` }))} />
          <TextField id="ruang-kode" label="Kode ruangan" value={room.code} onChange={(code) => setRoom({ ...room, code })} />
          <TextField id="ruang-nama" label="Nama ruangan/area" value={room.name} onChange={(name) => setRoom({ ...room, name })} />
          <TextField id="ruang-lantai" label="Lantai" value={room.floor} onChange={(floor) => setRoom({ ...room, floor })} />
          <SelectField id="ruang-tipe" label="Tipe" value={room.roomType} onChange={(roomType) => setRoom({ ...room, roomType })} options={ROOM_TYPES.map((value) => ({ value, label: ROOM_TYPE_LABELS[value] }))} />
          <TextField id="ruang-slug" label="Slug QR (mis. LOBI)" value={room.qrCodeSlug} onChange={(qrCodeSlug) => setRoom({ ...room, qrCodeSlug })} />
        </MasterForm>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5">
        <h3 className="font-semibold">
          Gedung (<span className="font-mono tabular-nums">{master.buildings.length}</span>)
        </h3>
        <ul className="mt-3 divide-y divide-white/[0.08]">
          {master.buildings.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <span>
                <span className="ticket-code font-semibold">{row.code}</span> · {row.name} ·{" "}
                <span className="font-mono tabular-nums">{row.floors}</span> lantai
              </span>
              <DeleteButton label={`gedung ${row.code}`} onDelete={() => mutateMaster("building", "delete", { id: row.id })} />
            </li>
          ))}
        </ul>
      </div>

      <MasterForm
        title="Ubah ruangan"
        onSubmit={() =>
          selectedRoom
            ? mutateMaster("room", "update", {
                ...editValues,
                id: selectedRoom.id,
                floor: Number(editValues.floor),
                isActive: editValues.isActive === "true",
              })
            : Promise.resolve("Pilih ruangan dulu.")
        }
      >
        <SelectField
          id="edit-ruang-pilih"
          label="Ruangan"
          value={editRoomId}
          onChange={(id) => {
            setEditRoomId(id);
            setEditRoom({});
          }}
          options={[
            { value: "", label: "Pilih ruangan" },
            ...master.rooms.map((row) => ({
              value: row.id,
              label: `${row.name} (${row.code})`,
            })),
          ]}
        />
        <SelectField id="edit-ruang-gedung" label="Gedung" value={editValues.buildingId} onChange={(value) => setEditRoom({ ...editRoom, buildingId: value })} options={master.buildings.map((row) => ({ value: row.id, label: row.name }))} />
        <TextField id="edit-ruang-kode" label="Kode" value={editValues.code} onChange={(value) => setEditRoom({ ...editRoom, code: value })} />
        <TextField id="edit-ruang-nama" label="Nama" value={editValues.name} onChange={(value) => setEditRoom({ ...editRoom, name: value })} />
        <TextField id="edit-ruang-lantai" label="Lantai" value={editValues.floor} onChange={(value) => setEditRoom({ ...editRoom, floor: value })} />
        <SelectField id="edit-ruang-tipe" label="Tipe" value={editValues.roomType} onChange={(value) => setEditRoom({ ...editRoom, roomType: value })} options={ROOM_TYPES.map((value) => ({ value, label: ROOM_TYPE_LABELS[value] }))} />
        <TextField id="edit-ruang-slug" label="Slug QR" value={editValues.qrCodeSlug} onChange={(value) => setEditRoom({ ...editRoom, qrCodeSlug: value })} />
        <SelectField id="edit-ruang-aktif" label="Status master" value={editValues.isActive} onChange={(value) => setEditRoom({ ...editRoom, isActive: value })} options={[{ value: "true", label: "Aktif (tampil di form & QR)" }, { value: "false", label: "Nonaktif (disembunyikan)" }]} />
      </MasterForm>

      <div className="rounded-2xl border border-border bg-card p-5">
        <h3 className="font-semibold">
          Ruangan & area (<span className="font-mono tabular-nums">{master.rooms.length}</span>)
        </h3>
        <ul className="mt-3 divide-y divide-white/[0.08]">
          {master.rooms.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <span>
                <span className="ticket-code font-semibold">{row.code}</span> · {row.name} · Lantai{" "}
                <span className="font-mono tabular-nums">{row.floor}</span> · {row.buildingName} · QR{" "}
                <span className="ticket-code">{row.qrCodeSlug}</span>
                {row.isActive ? "" : " · Nonaktif"}
              </span>
              <DeleteButton label={`ruangan ${row.code}`} onDelete={() => mutateMaster("room", "delete", { id: row.id })} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function AssetsTab({ master }: { master: MasterData }) {
  const [roomId, setRoomId] = useState(master.rooms[0]?.id ?? "");
  const [asset, setAsset] = useState({
    assetCode: "",
    name: "",
    assetType: "PC",
    specs: "",
    qrCodeSlug: "",
    status: "AKTIF",
  });
  const [editAssetId, setEditAssetId] = useState("");
  const selected = master.assets.find((row) => row.id === editAssetId);
  const [edit, setEdit] = useState<Record<string, string>>({});
  const values = {
    roomId: edit.roomId ?? selected?.roomId ?? "",
    assetCode: edit.assetCode ?? selected?.assetCode ?? "",
    name: edit.name ?? selected?.name ?? "",
    assetType: edit.assetType ?? selected?.assetType ?? "PC",
    specs: edit.specs ?? selected?.specs ?? "",
    qrCodeSlug: edit.qrCodeSlug ?? selected?.qrCodeSlug ?? "",
    status: edit.status ?? selected?.status ?? "AKTIF",
    isActive: edit.isActive ?? String(selected?.isActive ?? true),
  };
  const roomOptions = master.rooms.map((row) => ({
    value: row.id,
    label: `${row.name} (${row.code})`,
  }));

  return (
    <div className="mt-6 space-y-5">
      <MasterForm
        title="Tambah aset / nomor PC lab"
        onSubmit={() => mutateMaster("asset", "create", { ...asset, roomId })}
      >
        <SelectField id="aset-ruang" label="Ruangan" value={roomId} onChange={setRoomId} options={roomOptions} />
        <TextField id="aset-kode" label="Kode aset (mis. LAB208-PC-21)" value={asset.assetCode} onChange={(assetCode) => setAsset({ ...asset, assetCode })} />
        <TextField id="aset-nama" label="Nama aset" value={asset.name} onChange={(name) => setAsset({ ...asset, name })} />
        <SelectField id="aset-tipe" label="Tipe" value={asset.assetType} onChange={(assetType) => setAsset({ ...asset, assetType })} options={ASSET_TYPES.map((value) => ({ value, label: ASSET_TYPE_LABELS[value] }))} />
        <TextField id="aset-slug" label="Slug QR (mis. LAB208-PC-21)" value={asset.qrCodeSlug} onChange={(qrCodeSlug) => setAsset({ ...asset, qrCodeSlug })} />
        <SelectField id="aset-status" label="Status" value={asset.status} onChange={(status) => setAsset({ ...asset, status })} options={ASSET_STATUSES.map((value) => ({ value, label: ASSET_STATUS_LABELS[value] }))} />
        <TextField id="aset-spek" label="Spesifikasi (opsional)" value={asset.specs} required={false} onChange={(specs) => setAsset({ ...asset, specs })} />
      </MasterForm>

      <MasterForm
        title="Ubah aset"
        onSubmit={() =>
          selected
            ? mutateMaster("asset", "update", {
                ...values,
                id: selected.id,
                isActive: values.isActive === "true",
              })
            : Promise.resolve("Pilih aset dulu.")
        }
      >
        <SelectField
          id="edit-aset-pilih"
          label="Aset"
          value={editAssetId}
          onChange={(id) => {
            setEditAssetId(id);
            setEdit({});
          }}
          options={[
            { value: "", label: "Pilih aset" },
            ...master.assets.map((row) => ({
              value: row.id,
              label: `${row.assetCode} · ${row.name}`,
            })),
          ]}
        />
        <SelectField id="edit-aset-ruang" label="Ruangan" value={values.roomId} onChange={(value) => setEdit({ ...edit, roomId: value })} options={roomOptions} />
        <TextField id="edit-aset-kode" label="Kode aset" value={values.assetCode} onChange={(value) => setEdit({ ...edit, assetCode: value })} />
        <TextField id="edit-aset-nama" label="Nama" value={values.name} onChange={(value) => setEdit({ ...edit, name: value })} />
        <SelectField id="edit-aset-tipe" label="Tipe" value={values.assetType} onChange={(value) => setEdit({ ...edit, assetType: value })} options={ASSET_TYPES.map((value) => ({ value, label: ASSET_TYPE_LABELS[value] }))} />
        <TextField id="edit-aset-slug" label="Slug QR" value={values.qrCodeSlug} onChange={(value) => setEdit({ ...edit, qrCodeSlug: value })} />
        <SelectField id="edit-aset-status" label="Status" value={values.status} onChange={(value) => setEdit({ ...edit, status: value })} options={ASSET_STATUSES.map((value) => ({ value, label: ASSET_STATUS_LABELS[value] }))} />
        <SelectField id="edit-aset-aktif" label="Status master" value={values.isActive} onChange={(value) => setEdit({ ...edit, isActive: value })} options={[{ value: "true", label: "Aktif (tampil di form & QR)" }, { value: "false", label: "Nonaktif (disembunyikan)" }]} />
        <TextField id="edit-aset-spek" label="Spesifikasi (opsional)" value={values.specs} required={false} onChange={(value) => setEdit({ ...edit, specs: value })} />
      </MasterForm>

      <div className="rounded-2xl border border-border bg-card p-5">
        <h3 className="font-semibold">
          Aset (<span className="font-mono tabular-nums">{master.assets.length}</span>)
        </h3>
        <ul className="mt-3 divide-y divide-white/[0.08]">
          {master.assets.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <span>
                <span className="ticket-code font-semibold">{row.assetCode}</span> · {row.name} · {row.roomName} · {ASSET_STATUS_LABELS[row.status]} · QR{" "}
                <span className="ticket-code">{row.qrCodeSlug}</span>
                {row.isActive ? "" : " · Nonaktif"}
              </span>
              <DeleteButton label={`aset ${row.assetCode}`} onDelete={() => mutateMaster("asset", "delete", { id: row.id })} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function AdminDashboard({
  summary,
  tickets,
  divisions,
  technicians,
  master,
  qrData,
  configuredOrigin,
}: {
  summary: AdminSummary;
  tickets: StaffTicket[];
  divisions: { id: string; name: string }[];
  technicians: TechnicianOption[];
  master: MasterData;
  qrData: QrMasterData;
  configuredOrigin: string | null;
}) {
  const { activeHash, selectHash } = useHashRoute("admin", "ringkasan");
  const counts = useMemo(
    () =>
      ({
        tiket: tickets.length,
        ruangan: master.rooms.length,
        aset: master.assets.length,
      }) satisfies Partial<Record<AdminHash, number>>,
    [tickets.length, master.rooms.length, master.assets.length],
  );
  return (
    <section>
      <HashTabs
        tabs={HASH_SECTIONS.admin}
        active={activeHash}
        onSelect={selectHash}
        counts={counts}
      />
      {activeHash === "ringkasan" ? <SummaryTab summary={summary} /> : null}
      {activeHash === "tiket" ? (
        <TicketsTab
          tickets={tickets}
          divisions={divisions}
          technicians={technicians}
        />
      ) : null}
      {activeHash === "ruangan" ? <RoomsTab master={master} /> : null}
      {activeHash === "aset" ? <AssetsTab master={master} /> : null}
      {activeHash === "qr-generator" ? (
        <div className="mt-6">
          <p className="max-w-2xl leading-relaxed text-muted-foreground">
            Generator yang sama dengan halaman publik /qr: QR vektor berlatar
            putih siap cetak untuk semua ruangan (lab, kelas, lobi, koridor,
            toilet, perpustakaan) dan aset dari master data.
          </p>
          <QrLabelGrid
            data={qrData}
            configuredOrigin={configuredOrigin}
            isExample={false}
          />
        </div>
      ) : null}
    </section>
  );
}
