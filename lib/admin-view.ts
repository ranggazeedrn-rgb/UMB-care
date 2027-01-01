/** Pilihan tampilan daftar tiket admin: kartu detail atau tabel ringkas. */
export type AdminTicketView = "kartu" | "tabel";

export const ADMIN_TICKET_VIEW_STORAGE_KEY = "umb-care:admin-ticket-view";

export function parseAdminTicketView(raw: string | null): AdminTicketView {
  return raw === "tabel" ? "tabel" : "kartu";
}
