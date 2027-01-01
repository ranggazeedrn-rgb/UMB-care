import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import type { AssetType, RoomType } from "@/types/domain";
import { assetStatusEnum } from "./enums";

export const buildings = pgTable("buildings", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: varchar("code", { length: 20 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  floors: integer("floors").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const rooms = pgTable(
  "rooms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    buildingId: uuid("building_id")
      .notNull()
      .references(() => buildings.id, { onDelete: "cascade" }),
    code: varchar("code", { length: 30 }).notNull().unique(),
    name: varchar("name", { length: 120 }).notNull(),
    floor: integer("floor").notNull().default(1),
    roomType: varchar("room_type", { length: 50 }).$type<RoomType>().notNull(),
    qrCodeSlug: varchar("qr_code_slug", { length: 100 }).notNull().unique(),
    // Master lama generik dinonaktifkan seed (migrasi 0003), bukan dihapus,
    // agar riwayat tiket tetap utuh tetapi tidak ditawarkan lagi.
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_rooms_building").on(table.buildingId)],
);

export const assets = pgTable(
  "assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    assetCode: varchar("asset_code", { length: 50 }).notNull().unique(),
    name: varchar("name", { length: 120 }).notNull(),
    assetType: varchar("asset_type", { length: 50 }).$type<AssetType>().notNull(),
    specs: text("specs"),
    qrCodeSlug: varchar("qr_code_slug", { length: 100 }).notNull().unique(),
    status: assetStatusEnum("status").notNull().default("AKTIF"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_assets_room").on(table.roomId)],
);
