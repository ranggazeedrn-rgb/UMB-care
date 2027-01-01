import type {
  AssetStatus,
  AssetType,
  RoomType,
  TicketPriority,
  TicketStatus,
  TriageStatus,
  UserRole,
} from "./domain";

export interface Division {
  id: string;
  name: string;
  description: string | null;
  createdAt: Date;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  divisionId: string | null;
  nimOrNip: string | null;
  phone: string | null;
  isActive: boolean;
  createdAt: Date;
}

export interface Building {
  id: string;
  code: string;
  name: string;
  floors: number;
  createdAt: Date;
}

export interface Room {
  id: string;
  buildingId: string;
  code: string;
  name: string;
  floor: number;
  roomType: RoomType;
  qrCodeSlug: string;
  isActive: boolean;
  createdAt: Date;
}

export interface Asset {
  id: string;
  roomId: string;
  assetCode: string;
  name: string;
  assetType: AssetType;
  specs: string | null;
  qrCodeSlug: string;
  status: AssetStatus;
  isActive: boolean;
  createdAt: Date;
}

export interface Category {
  id: string;
  divisionId: string;
  name: string;
  defaultPriority: TicketPriority;
  createdAt: Date;
}

export interface Ticket {
  id: string;
  ticketCode: string;
  reporterId: string | null;
  reporterName: string;
  reporterContact: string | null;
  categoryId: string;
  divisionId: string;
  assignedTo: string | null;
  roomId: string;
  assetId: string | null;
  title: string;
  description: string;
  photoUrl: string | null;
  priority: TicketPriority;
  status: TicketStatus;
  affectedCount: number;
  triageStatus: TriageStatus | null;
  triageReason: string | null;
  triageSuggestedPriority: TicketPriority | null;
  triageCheckedAt: Date | null;
  resolutionNote: string | null;
  resolutionPhotoUrl: string | null;
  rating: number | null;
  feedback: string | null;
  resolvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TicketLog {
  id: string;
  ticketId: string;
  actorId: string | null;
  actorName: string;
  previousStatus: TicketStatus | null;
  newStatus: TicketStatus;
  note: string | null;
  createdAt: Date;
}
