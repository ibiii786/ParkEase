import type { ObjectId } from "mongodb";
import type { ReservationStatus, Role, SlotType, VehicleType } from "./config";

export interface UserDoc {
  _id: ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  phone?: string;
  role: Role;
  assignedLotId?: ObjectId | null;
  createdAt: Date;
}

export interface VehicleDoc {
  _id: ObjectId;
  userId: ObjectId;
  plateNumber: string;
  type: VehicleType;
  make?: string;
  colour?: string;
  createdAt: Date;
}

export interface LotDoc {
  _id: ObjectId;
  name: string;
  address: string;
  city: string;
  location: { type: "Point"; coordinates: [number, number] };
  openingHours: { open: string; close: string; is24h: boolean };
  floors: { code: string; name: string }[];
  amenities: string[];
  peak?: { from: string; to: string; multiplier: number } | null;
  isActive: boolean;
  createdAt: Date;
}

export interface SlotDoc {
  _id: ObjectId;
  lotId: ObjectId;
  floor: string;
  code: string;
  type: SlotType;
  pricePerHour: number;
  status: "active" | "maintenance";
  position: { row: number; col: number };
  version: number; // bumped inside every booking transaction (acts as a lock)
}

export interface StatusEvent {
  status: ReservationStatus;
  at: Date;
  byUserId: ObjectId | null;
  note?: string;
}

export interface ReservationDoc {
  _id: ObjectId;
  bookingCode: string;
  kind: "booking" | "maintenance";
  userId: ObjectId;
  vehicleId: ObjectId | null;
  plateNumber: string | null;
  lotId: ObjectId;
  slotId: ObjectId;
  slotCode: string;
  startTime: Date;
  endTime: Date;
  status: ReservationStatus;
  price: { base: number; overstay: number; total: number };
  checkInAt: Date | null;
  checkOutAt: Date | null;
  statusHistory: StatusEvent[];
  note?: string;
  createdAt: Date;
}

export interface HoldDoc {
  _id: ObjectId;
  slotId: ObjectId;
  userId: ObjectId;
  startTime: Date;
  endTime: Date;
  expiresAt: Date; // TTL index removes the document after this time
}

export interface NotificationDoc {
  _id: ObjectId;
  userId: ObjectId;
  type: string;
  message: string;
  read: boolean;
  createdAt: Date; // TTL: removed after 30 days
}

export interface AuditDoc {
  _id: ObjectId;
  actorId: ObjectId | null;
  action: string;
  entity: string;
  entityId: ObjectId | null;
  details?: Record<string, unknown>;
  at: Date;
}
