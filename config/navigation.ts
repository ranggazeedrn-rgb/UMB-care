import type { TicketStatus } from "@/types/domain";

export const ROUTES = {
  home: "/",
  report: "/lapor",
  ticketDetail: (code: string) => `/cek-tiket/${encodeURIComponent(code)}`,
  login: "/login",
  technician: "/teknisi",
  admin: "/admin",
} as const;

export const HASH_SECTIONS = {
  landing: [
    { id: "kategori", label: "Kategori layanan" },
    { id: "alur-lapor", label: "Alur lapor" },
    { id: "cek-tiket", label: "Cek tiket" },
    { id: "faq", label: "FAQ" },
  ],
  ticketDetail: [
    { id: "detail", label: "Detail laporan" },
    { id: "timeline", label: "Riwayat status" },
    { id: "feedback", label: "Umpan balik" },
  ],
  technician: [
    { id: "menunggu", label: "Menunggu" },
    { id: "diproses", label: "Diproses" },
    { id: "menunggu-sparepart", label: "Menunggu sparepart" },
    { id: "selesai", label: "Selesai" },
  ],
  admin: [
    { id: "ringkasan", label: "Ringkasan" },
    { id: "tiket", label: "Tiket" },
    { id: "ruangan", label: "Ruangan" },
    { id: "aset", label: "Aset" },
    { id: "qr-generator", label: "QR generator" },
  ],
} as const satisfies Record<string, readonly { id: string; label: string }[]>;

export type HashScope = keyof typeof HASH_SECTIONS;

export type HashId<S extends HashScope> = (typeof HASH_SECTIONS)[S][number]["id"];

export const DEFAULT_HASH: { [S in HashScope]: HashId<S> } = {
  landing: "kategori",
  ticketDetail: "detail",
  technician: "menunggu",
  admin: "ringkasan",
};

// Tab workspace teknisi memetakan hash ke status tiket di database.
export const TECHNICIAN_STATUS_BY_HASH: Record<
  "menunggu" | "diproses" | "menunggu-sparepart" | "selesai",
  TicketStatus
> = {
  menunggu: "MENUNGGU",
  diproses: "DIPROSES",
  "menunggu-sparepart": "MENUNGGU_SPAREPART",
  selesai: "SELESAI",
};

export interface NavItem {
  label: string;
  href: string;
}

export const MAIN_NAV: readonly NavItem[] = [
  { label: "Kategori", href: "/#kategori" },
  { label: "Alur lapor", href: "/#alur-lapor" },
  { label: "Cek tiket", href: "/#cek-tiket" },
  { label: "FAQ", href: "/#faq" },
];

export const ROLE_NAV: readonly NavItem[] = [
  { label: "Workspace teknisi", href: ROUTES.technician },
  { label: "Dashboard admin", href: ROUTES.admin },
];
