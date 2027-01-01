export const USER_ROLES = ["PELAPOR", "TEKNISI", "ADMIN"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const TICKET_PRIORITIES = ["RENDAH", "SEDANG", "TINGGI", "KRITIS"] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const TICKET_STATUSES = [
  "MENUNGGU",
  "DIPROSES",
  "MENUNGGU_SPAREPART",
  "SELESAI",
  "DITOLAK",
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TRIAGE_STATUSES = ["VALID", "PERLU_CEK", "INDIKASI_TES"] as const;
export type TriageStatus = (typeof TRIAGE_STATUSES)[number];

export const ASSET_STATUSES = ["AKTIF", "RUSAK", "PERBAIKAN", "NONAKTIF"] as const;
export type AssetStatus = (typeof ASSET_STATUSES)[number];

export const ROOM_TYPES = ["LAB_KOMPUTER", "KELAS", "KANTOR", "UMUM"] as const;
export type RoomType = (typeof ROOM_TYPES)[number];

export const ASSET_TYPES = ["PC", "PROYEKTOR", "AC", "ROUTER", "FURNITURE"] as const;
export type AssetType = (typeof ASSET_TYPES)[number];

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  PELAPOR: "Pelapor",
  TEKNISI: "Teknisi / Laboran",
  ADMIN: "Admin / Koordinator",
};

export const TICKET_PRIORITY_LABELS: Record<TicketPriority, string> = {
  RENDAH: "Rendah",
  SEDANG: "Sedang",
  TINGGI: "Tinggi",
  KRITIS: "Kritis",
};

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  MENUNGGU: "Menunggu",
  DIPROSES: "Diproses",
  MENUNGGU_SPAREPART: "Menunggu sparepart",
  SELESAI: "Selesai",
  DITOLAK: "Ditolak",
};

export const TICKET_STATUS_DESCRIPTIONS: Record<TicketStatus, string> = {
  MENUNGGU: "Tiket baru masuk antrean divisi dan belum ditangani.",
  DIPROSES: "Teknisi sedang mengerjakan perbaikan.",
  MENUNGGU_SPAREPART: "Perbaikan tertunda karena menunggu komponen atau alat.",
  SELESAI: "Perbaikan selesai dan tiket sudah ditutup.",
  DITOLAK: "Tiket ditolak, misalnya karena duplikat atau bukan kewenangan divisi.",
};

export const ASSET_STATUS_LABELS: Record<AssetStatus, string> = {
  AKTIF: "Aktif",
  RUSAK: "Rusak",
  PERBAIKAN: "Dalam perbaikan",
  NONAKTIF: "Nonaktif",
};

export const ROOM_TYPE_LABELS: Record<RoomType, string> = {
  LAB_KOMPUTER: "Lab Komputer",
  KELAS: "Ruang Kelas",
  KANTOR: "Kantor",
  UMUM: "Area Umum",
};

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  PC: "PC",
  PROYEKTOR: "Proyektor",
  AC: "AC",
  ROUTER: "Router / Access Point",
  FURNITURE: "Furniture",
};

export const TRIAGE_STATUS_LABELS: Record<TriageStatus, string> = {
  VALID: "Valid",
  PERLU_CEK: "Perlu cek",
  INDIKASI_TES: "Indikasi tes",
};
