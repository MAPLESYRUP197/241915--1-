// Plain data shapes stored by FixFlow. No logic here.
export enum Role {
  REQUESTER = 'REQUESTER',
  TECHNICIAN = 'TECHNICIAN',
  DISPATCHER = 'DISPATCHER',
}

export enum RequestStatus {
  OPEN = 'OPEN',
  ASSIGNED = 'ASSIGNED',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
  CLOSED = 'CLOSED',
  CANCELLED = 'CANCELLED',
}

export enum Priority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
}

export interface UserRecord {
  id: number;
  fullName: string;
  email: string;
  passwordHash: string;
  role: Role;
  categoryIds: number[]; // only used by technicians
}

export interface CategoryRecord {
  id: number;
  name: string;
  description: string;
  active: boolean;
}

export interface RequestRecord {
  id: number;
  title: string;
  description: string;
  categoryId: number;
  building: string;
  room: string;
  priority: Priority;
  status: RequestStatus;
  requesterId: number;
  assignedTechnicianId: number | null;
  resolutionNote: string | null;
  resolvedByTechnicianId: number | null; // who finished the current repair
  createdAt: string;
  updatedAt: string;
}

export interface HistoryRecord {
  id: number;
  requestId: number;
  oldStatus: RequestStatus | null; // null for the creation event
  newStatus: RequestStatus;
  actorId: number;
  note: string | null;
  createdAt: string;
}

export interface FeedbackRecord {
  id: number;
  requestId: number;
  userId: number;
  technicianId: number | null;
  rating: number;
  comment: string | null;
  createdAt: string;
}
