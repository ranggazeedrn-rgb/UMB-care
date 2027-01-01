import type { TicketPriority } from "@/types/domain";
import type { DivisionSlug } from "@/lib/report";

export interface ServiceCategory {
  name: string;
  defaultPriority: TicketPriority;
}

export interface ServiceDivision {
  /** Slug stabil untuk /lapor?divisi=<slug> dari kartu landing. */
  slug: DivisionSlug;
  name: string;
  description: string;
  categories: readonly ServiceCategory[];
}

/**
 * Salinan master data divisi dan kategori dari db/seed.sql.
 * Dipakai landing page agar daftar layanan tidak perlu query database.
 * Bila mengubah kategori di seed, perbarui daftar ini juga.
 */
export const SERVICE_DIVISIONS: readonly ServiceDivision[] = [
  {
    slug: "it-lab",
    name: "IT & Lab Komputer",
    description:
      "Menangani kerusakan PC, monitor, keyboard, mouse, dan software praktikum",
    categories: [
      { name: "Hardware PC / Monitor", defaultPriority: "TINGGI" },
      { name: "Software / OS Praktikum", defaultPriority: "SEDANG" },
      { name: "Peripheral PC (Keyboard, Mouse, Headset)", defaultPriority: "SEDANG" },
    ],
  },
  {
    slug: "jaringan",
    name: "Jaringan & Wi-Fi",
    description: "Menangani router, access point, dan kabel LAN",
    categories: [
      { name: "Jaringan Wi-Fi & LAN", defaultPriority: "TINGGI" },
      { name: "Router / Access Point", defaultPriority: "SEDANG" },
    ],
  },
  {
    slug: "sarpras",
    name: "Sarana & Prasarana",
    description: "Menangani AC, lampu, kursi, meja, pintu, dan kebocoran",
    categories: [
      { name: "AC & Ventilasi", defaultPriority: "SEDANG" },
      { name: "Listrik, Lampu & Stopkontak", defaultPriority: "TINGGI" },
      { name: "Furniture (Kursi, Meja, Pintu)", defaultPriority: "RENDAH" },
      { name: "Kebocoran & Plafon", defaultPriority: "TINGGI" },
      { name: "Proyektor & Perangkat Kelas", defaultPriority: "SEDANG" },
    ],
  },
  {
    slug: "kebersihan",
    name: "Kebersihan & Sanitasi",
    description: "Menangani kebersihan ruangan dan toilet",
    categories: [
      { name: "Kebersihan Ruangan", defaultPriority: "RENDAH" },
      { name: "Toilet & Sanitasi", defaultPriority: "SEDANG" },
      { name: "Sampah Menumpuk", defaultPriority: "RENDAH" },
    ],
  },
];
