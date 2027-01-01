import {
  TICKET_PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
  TRIAGE_STATUS_LABELS,
  type TicketPriority,
  type TicketStatus,
  type TriageStatus,
} from "@/types/domain";
import { cn } from "@/lib/utils";

/*
 * Soft pill ber-dot 6px sesuai DESIGN.md: latar transparan warna status,
 * teks tint terang, dot solid. Kuning emas/oranye hanya hidup di sini.
 */
const STATUS_CLASSES: Record<TicketStatus, { pill: string; dot: string }> = {
  MENUNGGU: {
    pill: "bg-status-menunggu-soft text-status-menunggu-foreground",
    dot: "bg-status-menunggu",
  },
  DIPROSES: {
    pill: "bg-status-diproses-soft text-status-diproses-foreground",
    dot: "bg-status-diproses",
  },
  MENUNGGU_SPAREPART: {
    pill: "bg-status-menunggu-sparepart-soft text-status-menunggu-sparepart-foreground",
    dot: "bg-status-menunggu-sparepart",
  },
  SELESAI: {
    pill: "bg-status-selesai-soft text-status-selesai-foreground",
    dot: "bg-status-selesai",
  },
  DITOLAK: {
    pill: "bg-status-ditolak-soft text-status-ditolak-foreground",
    dot: "bg-status-ditolak",
  },
};

const PRIORITY_CLASSES: Record<TicketPriority, { pill: string; dot: string }> =
  {
    RENDAH: {
      pill: "bg-priority-rendah-soft text-priority-rendah-foreground",
      dot: "bg-priority-rendah",
    },
    SEDANG: {
      pill: "bg-priority-sedang-soft text-priority-sedang-foreground",
      dot: "bg-priority-sedang",
    },
    TINGGI: {
      pill: "bg-priority-tinggi-soft text-priority-tinggi-foreground",
      dot: "bg-priority-tinggi",
    },
    KRITIS: {
      pill: "bg-priority-kritis-soft text-priority-kritis-foreground",
      dot: "bg-priority-kritis",
    },
  };

function SoftPill({
  label,
  pill,
  dot,
}: {
  label: string;
  pill: string;
  dot: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium leading-4",
        pill,
      )}
    >
      <span aria-hidden className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dot)} />
      {label}
    </span>
  );
}

export function StatusBadge({ status }: { status: TicketStatus }) {
  return <SoftPill label={TICKET_STATUS_LABELS[status]} {...STATUS_CLASSES[status]} />;
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  return (
    <SoftPill
      label={`Prioritas ${TICKET_PRIORITY_LABELS[priority].toLowerCase()}`}
      {...PRIORITY_CLASSES[priority]}
    />
  );
}

const TRIAGE_CLASSES: Record<TriageStatus, { pill: string; dot: string }> = {
  VALID: {
    pill: "bg-status-selesai-soft text-status-selesai-foreground",
    dot: "bg-status-selesai",
  },
  PERLU_CEK: {
    pill: "bg-status-menunggu-sparepart-soft text-status-menunggu-sparepart-foreground",
    dot: "bg-status-menunggu-sparepart",
  },
  INDIKASI_TES: {
    pill: "bg-status-ditolak-soft text-status-ditolak-foreground",
    dot: "bg-status-ditolak",
  },
};

export function TriageBadge({ triage }: { triage: TriageStatus | null }) {
  if (!triage) {
    return (
      <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium leading-4 text-muted-foreground">
        Triage: belum dinilai
      </span>
    );
  }
  return (
    <SoftPill
      label={`Triage: ${TRIAGE_STATUS_LABELS[triage]}`}
      {...TRIAGE_CLASSES[triage]}
    />
  );
}

/**
 * Jumlah orang terdampak ("+1 saya juga mengalami ini"). Angka mono
 * tabular; mulai 3 orang disorot soft emerald agar petugas melihat
 * dampak meluas, tanpa memakai warna status tiket.
 */
export function AffectedCountBadge({ count }: { count: number }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium leading-4 tabular-nums",
        count >= 3
          ? "bg-status-selesai-soft text-status-selesai-foreground"
          : "bg-muted text-muted-foreground",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "h-1.5 w-1.5 shrink-0 rounded-full",
          count >= 3 ? "bg-umb-emerald" : "bg-muted-foreground",
        )}
      />
      <span className="font-mono tabular-nums">{count}</span> terdampak
    </span>
  );
}
