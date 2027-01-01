import type { TicketStatus } from "@/types/domain";

/** Umpan balik hanya dibuka setelah tiket SELESAI dan belum dinilai. */
export function canSubmitFeedback(ticket: {
  status: TicketStatus;
  rating: number | null;
}): boolean {
  return ticket.status === "SELESAI" && ticket.rating === null;
}
