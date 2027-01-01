import { pgEnum } from "drizzle-orm/pg-core";
import {
  ASSET_STATUSES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  TRIAGE_STATUSES,
  USER_ROLES,
} from "@/types/domain";

export const userRoleEnum = pgEnum("user_role", USER_ROLES);
export const ticketPriorityEnum = pgEnum("ticket_priority", TICKET_PRIORITIES);
export const ticketStatusEnum = pgEnum("ticket_status", TICKET_STATUSES);
export const assetStatusEnum = pgEnum("asset_status", ASSET_STATUSES);
export const triageStatusEnum = pgEnum("triage_status", TRIAGE_STATUSES);
