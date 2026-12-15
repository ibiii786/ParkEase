import type { ClientSession, ObjectId } from "mongodb";
import type { SessionUser } from "./auth";
import { cols, getMongoClient } from "./db";
import { ApiError } from "./http";
import { audit, notify } from "./notify";

/** What a delete removes. With preview=true nothing is deleted and this is just the forecast. */
export interface DeleteReport {
  label: string;
  slots?: number;
  bookings: number;
  /** confirmed or checked-in bookings that haven't ended yet; their drivers get notified */
  upcoming: number;
  vehicles?: number;
  deleted: boolean;
}

/** Run every write of a cascade delete in one multi-document transaction: all of it happens or none. */
async function inTransaction(fn: (session: ClientSession) => Promise<void>) {
  const session = (await getMongoClient()).startSession();
  try {
    await session.withTransaction(fn, { writeConcern: { w: "majority" } });
  } finally {
    await session.endSession();
  }
}

const upcomingFilter = () => ({ kind: "booking" as const, status: { $in: ["confirmed", "checked_in"] as ("confirmed" | "checked_in")[] }, endTime: { $gt: new Date() } });

async function warnDrivers(match: Record<string, unknown>, why: string, exceptUser?: ObjectId) {
  const { reservations } = await cols();
  const affected = await reservations.find({ ...match, ...upcomingFilter() }, { projection: { userId: 1, bookingCode: 1 } }).toArray();
  return async () => {
    const byUser = new Map<string, { id: ObjectId; codes: string[] }>();
    for (const r of affected) {
      if (exceptUser && r.userId.equals(exceptUser)) continue;
      const k = r.userId.toHexString();
      if (!byUser.has(k)) byUser.set(k, { id: r.userId, codes: [] });
      byUser.get(k)!.codes.push(r.bookingCode);
    }
    for (const { id, codes } of byUser.values()) await notify([id], "booking_cancelled", `Booking ${codes.join(", ")} was cancelled: ${why}`);
  };
}

/** Delete a parking lot with all of its slots, bookings, maintenance blocks and holds. */
export async function deleteLot(admin: SessionUser, lotId: ObjectId, preview: boolean): Promise<DeleteReport> {
  const { lots, slots, reservations, holds, users } = await cols();
  const lot = await lots.findOne({ _id: lotId });
  if (!lot) throw new ApiError(404, "Lot not found.");
  const slotIds = (await slots.find({ lotId }, { projection: { _id: 1 } }).toArray()).map((s) => s._id);
  const report: DeleteReport = {
    label: lot.name,
    slots: slotIds.length,
    bookings: await reservations.countDocuments({ lotId, kind: "booking" }),
    upcoming: await reservations.countDocuments({ lotId, ...upcomingFilter() }),
    deleted: false,
  };
  if (preview) return report;

  const sendWarnings = await warnDrivers({ lotId }, `${lot.name} has been removed from ParkEase.`);
  await inTransaction(async (session) => {
    await reservations.deleteMany({ lotId }, { session });
    await holds.deleteMany({ slotId: { $in: slotIds } }, { session });
    await slots.deleteMany({ lotId }, { session });
    await users.updateMany({ assignedLotId: lotId }, { $set: { assignedLotId: null } }, { session });
    await lots.deleteOne({ _id: lotId }, { session });
  });
  await sendWarnings();
  await audit(admin._id, "delete_lot", "parkingLot", lotId, { name: lot.name, slots: report.slots, bookings: report.bookings });
  return { ...report, deleted: true };
}

/** Delete one slot with its bookings, maintenance blocks and holds. */
export async function deleteSlot(admin: SessionUser, slotId: ObjectId, preview: boolean): Promise<DeleteReport> {
  const { slots, reservations, holds } = await cols();
  const slot = await slots.findOne({ _id: slotId });
  if (!slot) throw new ApiError(404, "Slot not found.");
  const report: DeleteReport = {
    label: slot.code,
    bookings: await reservations.countDocuments({ slotId, kind: "booking" }),
    upcoming: await reservations.countDocuments({ slotId, ...upcomingFilter() }),
    deleted: false,
  };
  if (preview) return report;

  const sendWarnings = await warnDrivers({ slotId }, `slot ${slot.code} has been removed.`);
  await inTransaction(async (session) => {
    await reservations.deleteMany({ slotId }, { session });
    await holds.deleteMany({ slotId }, { session });
    await slots.deleteOne({ _id: slotId }, { session });
  });
  await sendWarnings();
  await audit(admin._id, "delete_slot", "slot", slotId, { code: slot.code, bookings: report.bookings });
  return { ...report, deleted: true };
}

/** Permanently delete one booking or maintenance block (cancelling keeps it; this removes it). */
export async function deleteReservation(admin: SessionUser, id: ObjectId, preview: boolean): Promise<DeleteReport> {
  const { reservations } = await cols();
  const r = await reservations.findOne({ _id: id });
  if (!r) throw new ApiError(404, "Reservation not found.");
  const live = (r.status === "confirmed" || r.status === "checked_in") && r.endTime > new Date() && r.kind === "booking";
  const report: DeleteReport = { label: r.bookingCode, bookings: 1, upcoming: live ? 1 : 0, deleted: false };
  if (preview) return report;
  await reservations.deleteOne({ _id: id });
  if (live && !r.userId.equals(admin._id)) await notify([r.userId], "booking_cancelled", `Booking ${r.bookingCode} was removed by an admin.`);
  await audit(admin._id, "delete_reservation", "reservation", id, { code: r.bookingCode, kind: r.kind });
  return { ...report, deleted: true };
}

/** Delete a user account with its vehicles, bookings, holds and notifications. */
export async function deleteUser(admin: SessionUser, uid: ObjectId, preview: boolean): Promise<DeleteReport> {
  const { users, vehicles, reservations, holds, notifications } = await cols();
  if (uid.equals(admin._id)) throw new ApiError(400, "You can't delete your own account while logged in with it.");
  const u = await users.findOne({ _id: uid });
  if (!u) throw new ApiError(404, "User not found.");
  if (u.role === "admin" && (await users.countDocuments({ role: "admin" })) <= 1) throw new ApiError(400, "This is the last admin account.");
  const report: DeleteReport = {
    label: `${u.name} (${u.email})`,
    vehicles: await vehicles.countDocuments({ userId: uid }),
    bookings: await reservations.countDocuments({ userId: uid, kind: "booking" }),
    upcoming: await reservations.countDocuments({ userId: uid, ...upcomingFilter() }),
    deleted: false,
  };
  if (preview) return report;
  await inTransaction(async (session) => {
    await reservations.deleteMany({ userId: uid, kind: "booking" }, { session });
    await vehicles.deleteMany({ userId: uid }, { session });
    await holds.deleteMany({ userId: uid }, { session });
    await notifications.deleteMany({ userId: uid }, { session });
    await users.deleteOne({ _id: uid }, { session });
  });
  await audit(admin._id, "delete_user", "user", uid, { email: u.email, bookings: report.bookings });
  return { ...report, deleted: true };
}
