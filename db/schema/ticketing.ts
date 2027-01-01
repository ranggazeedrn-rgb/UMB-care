import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { assets, rooms } from "./facilities";
import {
  ticketPriorityEnum,
  ticketStatusEnum,
  triageStatusEnum,
} from "./enums";
import { divisions, users } from "./organization";

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    divisionId: uuid("division_id")
      .notNull()
      .references(() => divisions.id, { onDelete: "restrict" }),
    name: varchar("name", { length: 100 }).notNull().unique(),
    defaultPriority: ticketPriorityEnum("default_priority").notNull().default("SEDANG"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_categories_division").on(table.divisionId)],
);

export const tickets = pgTable(
  "tickets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ticketCode: varchar("ticket_code", { length: 30 }).notNull().unique(),
    reporterId: uuid("reporter_id").references(() => users.id, { onDelete: "set null" }),
    reporterName: varchar("reporter_name", { length: 150 }).notNull(),
    reporterContact: varchar("reporter_contact", { length: 100 }),

    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    divisionId: uuid("division_id")
      .notNull()
      .references(() => divisions.id, { onDelete: "restrict" }),
    assignedTo: uuid("assigned_to").references(() => users.id, { onDelete: "set null" }),

    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "restrict" }),
    assetId: uuid("asset_id").references(() => assets.id, { onDelete: "set null" }),

    title: varchar("title", { length: 180 }).notNull(),
    description: text("description").notNull(),
    photoUrl: text("photo_url"),
    priority: ticketPriorityEnum("priority").notNull().default("SEDANG"),
    status: ticketStatusEnum("status").notNull().default("MENUNGGU"),
    // 1 = pelapor awal; naik lewat "+1 terdampak" (migrasi 0003).
    affectedCount: integer("affected_count").notNull().default(1),

    // Hasil triage anti-iseng (lib/triage.ts); nullable agar tiket lama
    // dan tiket sebelum migrasi 0002 tetap sah. Hanya label + alasan +
    // saran; tidak pernah mengubah status/prioritas secara otomatis.
    triageStatus: triageStatusEnum("triage_status"),
    triageReason: text("triage_reason"),
    triageSuggestedPriority: ticketPriorityEnum("triage_suggested_priority"),
    triageCheckedAt: timestamp("triage_checked_at", { withTimezone: true }),

    resolutionNote: text("resolution_note"),
    resolutionPhotoUrl: text("resolution_photo_url"),
    rating: smallint("rating"),
    feedback: text("feedback"),

    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    // Trigger set_updated_at di SQL adalah pengaman di database; $onUpdate
    // membuat perilaku yang sama terlihat dari sisi Drizzle.
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("idx_tickets_status").on(table.status),
    index("idx_tickets_division").on(table.divisionId),
    index("idx_tickets_room").on(table.roomId),
    index("idx_tickets_asset").on(table.assetId),
    index("idx_tickets_created_at").on(table.createdAt.desc()),
    index("idx_tickets_reporter").on(table.reporterId),
    index("idx_tickets_triage").on(table.triageStatus),
    index("idx_tickets_assigned_to").on(table.assignedTo),
    check("tickets_rating_check", sql`${table.rating} BETWEEN 1 AND 5`),
    check("tickets_affected_count_check", sql`${table.affectedCount} >= 1`),
  ],
);

export const ticketLogs = pgTable(
  "ticket_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    actorName: varchar("actor_name", { length: 150 }).notNull(),
    previousStatus: ticketStatusEnum("previous_status"),
    newStatus: ticketStatusEnum("new_status").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_ticket_logs_ticket").on(table.ticketId, table.createdAt)],
);
