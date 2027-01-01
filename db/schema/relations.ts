import { relations } from "drizzle-orm";
import { assets, buildings, rooms } from "./facilities";
import { divisions, users } from "./organization";
import { categories, ticketLogs, tickets } from "./ticketing";

export const divisionsRelations = relations(divisions, ({ many }) => ({
  users: many(users),
  categories: many(categories),
  tickets: many(tickets),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  division: one(divisions, {
    fields: [users.divisionId],
    references: [divisions.id],
  }),
  reportedTickets: many(tickets, { relationName: "ticketReporter" }),
  assignedTickets: many(tickets, { relationName: "ticketAssignee" }),
  ticketLogs: many(ticketLogs),
}));

export const buildingsRelations = relations(buildings, ({ many }) => ({
  rooms: many(rooms),
}));

export const roomsRelations = relations(rooms, ({ one, many }) => ({
  building: one(buildings, {
    fields: [rooms.buildingId],
    references: [buildings.id],
  }),
  assets: many(assets),
  tickets: many(tickets),
}));

export const assetsRelations = relations(assets, ({ one, many }) => ({
  room: one(rooms, {
    fields: [assets.roomId],
    references: [rooms.id],
  }),
  tickets: many(tickets),
}));

export const categoriesRelations = relations(categories, ({ one, many }) => ({
  division: one(divisions, {
    fields: [categories.divisionId],
    references: [divisions.id],
  }),
  tickets: many(tickets),
}));

export const ticketsRelations = relations(tickets, ({ one, many }) => ({
  reporter: one(users, {
    fields: [tickets.reporterId],
    references: [users.id],
    relationName: "ticketReporter",
  }),
  assignee: one(users, {
    fields: [tickets.assignedTo],
    references: [users.id],
    relationName: "ticketAssignee",
  }),
  category: one(categories, {
    fields: [tickets.categoryId],
    references: [categories.id],
  }),
  division: one(divisions, {
    fields: [tickets.divisionId],
    references: [divisions.id],
  }),
  room: one(rooms, {
    fields: [tickets.roomId],
    references: [rooms.id],
  }),
  asset: one(assets, {
    fields: [tickets.assetId],
    references: [assets.id],
  }),
  logs: many(ticketLogs),
}));

export const ticketLogsRelations = relations(ticketLogs, ({ one }) => ({
  ticket: one(tickets, {
    fields: [ticketLogs.ticketId],
    references: [tickets.id],
  }),
  actor: one(users, {
    fields: [ticketLogs.actorId],
    references: [users.id],
  }),
}));
