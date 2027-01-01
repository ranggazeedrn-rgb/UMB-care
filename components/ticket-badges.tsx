import {
  TICKET_PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
  type TicketPriority,
  type TicketStatus,
} from "@/types/domain";
import { cn } from "@/lib/utils";

const STATUS_CLASSES: Record<TicketStatus, string> = {
  MENUNGGU: "bg-status-menunggu text-status-menunggu-foreground",
  DIPROSES: "bg-status-diproses text-status-diproses-foreground",
  MENUNGGU_SPAREPART:
    "bg-status-menunggu-sparepart text-status-menunggu-sparepart-foreground",
  SELESAI: "bg-status-selesai text-status-selesai-foreground",
  DITOLAK: "bg-status-ditolak text-status-ditolak-foreground",
};

const PRIORITY_CLASSES: Record<TicketPriority, string> = {
  RENDAH: "bg-priority-rendah text-priority-rendah-foreground",
  SEDANG: "bg-priority-sedang text-priority-sedang-foreground",
  TINGGI: "bg-priority-tinggi text-priority-tinggi-foreground",
  KRITIS: "bg-priority-kritis text-priority-kritis-foreground",
};

export function StatusBadge({ status }: { status: TicketStatus }) {
  return (
    <span
      className={cn(
        "inline-flex min-h-7 items-center rounded-md px-2.5 text-xs font-bold",
        STATUS_CLASSES[status],
      )}
    >
      {TICKET_STATUS_LABELS[status]}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  return (
    <span
      className={cn(
        "inline-flex min-h-7 items-center rounded-md px-2.5 text-xs font-bold",
        PRIORITY_CLASSES[priority],
      )}
    >
      Prioritas {TICKET_PRIORITY_LABELS[priority].toLowerCase()}
    </span>
  );
}
