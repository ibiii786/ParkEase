import { ObjectId, type ClientSession, type Collection } from "mongodb";
import { ALLOWED_SLOTS, BLOCKING_STATUSES, RULES, type VehicleType } from "./config";
import { cols, getMongoClient } from "./db";
import { ApiError } from "./http";
import { audit, notify } from "./notify";
import { addMinutes, fmtDateTime, hhmmToMin, isOnStep, minutesBetween, pkParts } from "./time";
import type { LotDoc, ReservationDoc, SlotDoc } from "./types";
import type { SessionUser } from "./auth";

const BLOCKING = [...BLOCKING_STATUSES];

// ---------------------------------------------------------------- rules

/** Throws if [start, end) breaks a booking rule. */
export function checkWindow(lot: LotDoc, start: Date, end: Date, opts: { allowPastStart?: boolean } = {}) {
  if (isNaN(start.getTime()) || isNaN(end.getTime())) throw new ApiError(400, "Invalid start or end time.");
  if (!isOnStep(start) || !isOnStep(end)) throw new ApiError(400, `Times must be on ${RULES.STEP_MIN}-minute steps.`);
  const dur = minutesBetween(start, end);
  if (dur < RULES.MIN_DURATION_MIN) throw new ApiError(400, `Minimum booking is ${RULES.MIN_DURATION_MIN} minutes.`);
  if (dur > RULES.MAX_DURATION_MIN) throw new ApiError(400, `Maximum booking is ${RULES.MAX_DURATION_MIN / 60} hours.`);
  const now = new Date();
  if (!opts.allowPastStart && start < addMinutes(now, -RULES.STEP_MIN))
    throw new ApiError(400, "You can't book a time in the past.");
  if (start > addMinutes(now, RULES.MAX_ADVANCE_DAYS * 24 * 60))
    throw new ApiError(400, `You can book at most ${RULES.MAX_ADVANCE_DAYS} days ahead.`);
  if (!lot.openingHours.is24h) {
    const s = pkParts(start);
    const e = pkParts(addMinutes(end, -1));
    const open = hhmmToMin(lot.openingHours.open);
    const close = hhmmToMin(lot.openingHours.close);
    if (s.dateKey !== e.dateKey || s.minuteOfDay < open || e.minuteOfDay + 1 > close)
      throw new ApiError(400, `${lot.name} is open ${lot.openingHours.open}–${lot.openingHours.close}. Book within those hours.`);
  }
}

/** Price in rupees: each 15-minute block at the slot's hourly rate, peak blocks multiplied. */
export function priceFor(slot: SlotDoc, lot: LotDoc, start: Date, end: Date) {
  const blocks = minutesBetween(start, end) / RULES.STEP_MIN;
  const perBlock = slot.pricePerHour / (60 / RULES.STEP_MIN);
  let total = 0;
  for (let i = 0; i < blocks; i++) {
    const t = pkParts(addMinutes(start, i * RULES.STEP_MIN)).minuteOfDay;
    const peak = lot.peak && t >= hhmmToMin(lot.peak.from) && t < hhmmToMin(lot.peak.to);
    total += perBlock * (peak ? lot.peak!.multiplier : 1);
  }
  return Math.round(total);
}

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function newBookingCode() {
  let s = "PK-";
  for (let i = 0; i < 6; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return s;
}

// ---------------------------------------------------------------- the overlap query

/**
 * Any active reservation on this slot overlapping [start, end)?
 * Two ranges overlap iff existing.start < new.end AND existing.end > new.start.
 * Served by the partial index { slotId, startTime, endTime }.
 */
function findClash(
  reservations: Collection<ReservationDoc>,
  slotId: ObjectId,
  start: Date,
  end: Date,
  session?: ClientSession,
  excludeId?: ObjectId,
) {
  return reservations.find(
    {
      slotId,
      status: { $in: BLOCKING },
      startTime: { $lt: end },
      endTime: { $gt: start },
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    },
    { session },
  ).toArray();
}

// ---------------------------------------------------------------- housekeeping

/** Bookings nobody checked in to become no_show; finished maintenance blocks become completed. */
export async function sweepExpired() {
  const { reservations } = await cols();
  const now = new Date();
  const cutoff = addMinutes(now, -RULES.NO_SHOW_GRACE_MIN);
  const late = await reservations
    .find({ kind: "booking", status: "confirmed", startTime: { $lt: cutoff } }, { projection: { _id: 1, userId: 1, bookingCode: 1 } })
    .limit(500)
    .toArray();
  if (late.length) {
    await reservations.updateMany(
      { _id: { $in: late.map((r) => r._id) }, status: "confirmed" },
      { $set: { status: "no_show" }, $push: { statusHistory: { status: "no_show", at: now, byUserId: null, note: "Not checked in within grace period" } } },
    );
    for (const r of late) await notify([r.userId], "no_show", `Booking ${r.bookingCode} was marked as a no-show and the slot was released.`);
  }
  const maint = await reservations.updateMany(
    { kind: "maintenance", status: "confirmed", endTime: { $lte: now } },
    { $set: { status: "completed" }, $push: { statusHistory: { status: "completed", at: now, byUserId: null } } },
  );
  return { noShows: late.length, maintenanceClosed: maint.modifiedCount };
}

// ---------------------------------------------------------------- availability

export type SlotState = "free" | "reserved" | "occupied" | "mine" | "held" | "blocked" | "maintenance";

export async function availability(lotId: ObjectId, start: Date, end: Date, me?: ObjectId | null) {
  const { slots, reservations, holds } = await cols();
  const lotSlots = await slots.find({ lotId }).sort({ floor: 1, "position.row": 1, "position.col": 1 }).toArray();
  const [busy, held] = await Promise.all([
    reservations
      .find(
        { lotId, status: { $in: BLOCKING }, startTime: { $lt: end }, endTime: { $gt: start } },
        { projection: { slotId: 1, userId: 1, status: 1, kind: 1, endTime: 1 } },
      )
      .toArray(),
    holds
      .find({ slotId: { $in: lotSlots.map((s) => s._id) }, expiresAt: { $gt: new Date() }, startTime: { $lt: end }, endTime: { $gt: start } })
      .toArray(),
  ]);

  const bySlot = new Map<string, SlotState>();
  for (const r of busy) {
    const key = r.slotId.toHexString();
    let st: SlotState =
      r.kind === "maintenance" ? "blocked" : me && r.userId.equals(me) ? "mine" : r.status === "checked_in" ? "occupied" : "reserved";
    // "mine" wins over others so drivers always see their own booking.
    if (bySlot.get(key) === "mine") st = "mine";
    bySlot.set(key, st);
  }
  for (const h of held) {
    const key = h.slotId.toHexString();
    if (!bySlot.has(key) && !(me && h.userId.equals(me))) bySlot.set(key, "held");
  }

  return lotSlots.map((s) => ({
    _id: s._id.toHexString(),
    code: s.code,
    floor: s.floor,
    type: s.type,
    pricePerHour: s.pricePerHour,
    position: s.position,
    state: (s.status === "maintenance" ? "maintenance" : (bySlot.get(s._id.toHexString()) ?? "free")) as SlotState,
  }));
}

/** Nearest free slot (same floor first, then any floor) that suits the vehicle, for the same window. */
async function suggestAlternative(slot: SlotDoc, start: Date, end: Date, vehicleType: VehicleType | null) {
  const list = await availability(slot.lotId, start, end);
  const allowed = vehicleType ? ALLOWED_SLOTS[vehicleType] : [slot.type];
  const free = list.filter((s) => s.state === "free" && s._id !== slot._id.toHexString() && allowed.includes(s.type));
  const dist = (s: (typeof list)[number]) =>
    (s.floor === slot.floor ? 0 : 1000) + Math.abs(s.position.row - slot.position.row) + Math.abs(s.position.col - slot.position.col);
  free.sort((a, b) => dist(a) - dist(b));
  return free[0] ? { slotId: free[0]._id, code: free[0].code, floor: free[0].floor } : null;
}

// ---------------------------------------------------------------- create

export interface CreateInput {
  slotId: ObjectId;
  start: Date;
  end: Date;
  vehicleId?: ObjectId | null;
  kind?: "booking" | "maintenance";
  force?: boolean; // maintenance only: cancel bookings in the way
  note?: string;
}

/**
 * Create a reservation with a guarantee that no two active reservations on one
 * slot overlap, even under concurrent requests.
 *
 * How: inside a multi-document transaction we first WRITE to the slot document
 * ($inc version). Two transactions that write the same document cannot both
 * commit: MongoDB aborts the later one with a WriteConflict (a transient error),
 * and withTransaction() retries it. On the retry its snapshot already contains
 * the winner's reservation, so the overlap check fails and it is rejected.
 */
export async function createReservation(user: SessionUser, input: CreateInput) {
  const { slots, lots, vehicles, reservations, holds } = await cols();
  const kind = input.kind ?? "booking";
  const { start, end } = input;

  const slot = await slots.findOne({ _id: input.slotId });
  if (!slot) throw new ApiError(404, "Slot not found.");
  const lot = await lots.findOne({ _id: slot.lotId });
  if (!lot || !lot.isActive) throw new ApiError(404, "This parking lot is not available.");

  let vehicle = null;
  if (kind === "booking") {
    if (slot.status !== "active") throw new ApiError(409, `Slot ${slot.code} is under maintenance.`);
    checkWindow(lot, start, end);
    if (!input.vehicleId) throw new ApiError(400, "Choose a vehicle.");
    vehicle = await vehicles.findOne({ _id: input.vehicleId, userId: user._id });
    if (!vehicle) throw new ApiError(400, "Vehicle not found on your account.");
    if (!ALLOWED_SLOTS[vehicle.type].includes(slot.type))
      throw new ApiError(400, `A ${vehicle.type} can't park in a ${slot.type} slot.`);
    const active = await reservations.countDocuments({ userId: user._id, kind: "booking", status: { $in: BLOCKING }, endTime: { $gt: new Date() } });
    if (active >= RULES.MAX_ACTIVE_PER_USER)
      throw new ApiError(400, `You already have ${RULES.MAX_ACTIVE_PER_USER} active bookings. Cancel or finish one first.`);
    const otherHold = await holds.findOne({
      slotId: slot._id, userId: { $ne: user._id }, expiresAt: { $gt: new Date() }, startTime: { $lt: end }, endTime: { $gt: start },
    });
    if (otherHold) throw new ApiError(409, "Someone else is confirming this slot right now. Try another slot or wait a few minutes.", {
      code: "SLOT_HELD", suggestion: await suggestAlternative(slot, start, end, vehicle.type),
    });
  } else {
    if (!(end > start) || !isOnStep(start) || !isOnStep(end)) throw new ApiError(400, "Invalid maintenance window.");
  }

  const now = new Date();
  const doc: ReservationDoc = {
    _id: new ObjectId(),
    bookingCode: newBookingCode(),
    kind,
    userId: user._id,
    vehicleId: vehicle?._id ?? null,
    plateNumber: vehicle?.plateNumber ?? null,
    lotId: lot._id,
    slotId: slot._id,
    slotCode: slot.code,
    startTime: start,
    endTime: end,
    status: "confirmed",
    price: kind === "booking" ? { base: priceFor(slot, lot, start, end), overstay: 0, total: 0 } : { base: 0, overstay: 0, total: 0 },
    checkInAt: null,
    checkOutAt: null,
    statusHistory: [{ status: "confirmed", at: now, byUserId: user._id, note: input.note }],
    note: input.note,
    createdAt: now,
  };
  doc.price.total = doc.price.base;

  const client = await getMongoClient();
  const session = client.startSession();
  let cancelled: ReservationDoc[] = [];
  try {
    await session.withTransaction(
      async () => {
        cancelled = [];
        // 1. Lock: any concurrent transaction booking this slot now conflicts with us.
        const lock = await slots.updateOne({ _id: slot._id }, { $inc: { version: 1 } }, { session });
        if (lock.matchedCount === 0) throw new ApiError(404, "Slot not found.");

        // 2. Overlap check, inside the same snapshot.
        const clashes = await findClash(reservations, slot._id, start, end, session);
        if (clashes.length) {
          const bookings = clashes.filter((c) => c.kind === "booking");
          const canForce = kind === "maintenance" && input.force && clashes.every((c) => c.kind === "booking" && c.status === "confirmed");
          if (!canForce) {
            throw new ApiError(409, kind === "maintenance"
              ? `${clashes.length} reservation(s) already use this slot then. Tick "cancel affected bookings" to block it anyway.`
              : `Slot ${slot.code} is already booked for part of that time.`, { code: "SLOT_TAKEN" });
          }
          await reservations.updateMany(
            { _id: { $in: bookings.map((b) => b._id) } },
            { $set: { status: "cancelled" }, $push: { statusHistory: { status: "cancelled", at: now, byUserId: user._id, note: "Cancelled for maintenance" } } },
            { session },
          );
          cancelled = bookings;
        }

        // 3. Insert.
        await reservations.insertOne(doc, { session });
      },
      { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" }, readPreference: "primary" },
    );
  } catch (e) {
    if (e instanceof ApiError && e.extra.code === "SLOT_TAKEN" && kind === "booking") {
      e.extra.suggestion = await suggestAlternative(slot, start, end, vehicle?.type ?? null);
    }
    throw e;
  } finally {
    await session.endSession();
  }

  await holds.deleteMany({ slotId: slot._id, userId: user._id });
  if (kind === "booking") {
    await notify([user._id], "booking_confirmed", `Booking ${doc.bookingCode} confirmed: ${lot.name}, slot ${slot.code}, ${fmtDateTime(start)}.`);
  } else {
    if (cancelled.length)
      await notify(cancelled.map((c) => c.userId), "booking_cancelled",
        `Sorry, slot ${slot.code} at ${lot.name} needs maintenance. Your booking was cancelled. Please book another slot.`);
    await audit(user._id, "maintenance_block", "slot", slot._id, { start, end, cancelled: cancelled.map((c) => c.bookingCode) });
  }
  return doc;
}

// ---------------------------------------------------------------- holds

export async function placeHold(user: SessionUser, slotId: ObjectId, start: Date, end: Date) {
  const { slots, lots, reservations, holds } = await cols();
  const slot = await slots.findOne({ _id: slotId });
  if (!slot || slot.status !== "active") throw new ApiError(404, "Slot not available.");
  const lot = await lots.findOne({ _id: slot.lotId });
  if (!lot) throw new ApiError(404, "Lot not found.");
  checkWindow(lot, start, end);
  const now = new Date();
  const [clash, other] = await Promise.all([
    findClash(reservations, slotId, start, end),
    holds.findOne({ slotId, userId: { $ne: user._id }, expiresAt: { $gt: now }, startTime: { $lt: end }, endTime: { $gt: start } }),
  ]);
  if (clash.length) throw new ApiError(409, `Slot ${slot.code} is already booked for part of that time.`);
  if (other) throw new ApiError(409, "Someone else is confirming this slot right now.");
  await holds.deleteMany({ userId: user._id });
  const expiresAt = addMinutes(now, RULES.HOLD_MIN);
  await holds.insertOne({ _id: new ObjectId(), slotId, userId: user._id, startTime: start, endTime: end, expiresAt });
  return { expiresAt, price: priceFor(slot, lot, start, end) };
}

// ---------------------------------------------------------------- change state

async function loadForUpdate(id: ObjectId) {
  const { reservations } = await cols();
  const r = await reservations.findOne({ _id: id });
  if (!r) throw new ApiError(404, "Reservation not found.");
  return r;
}

export async function cancelReservation(user: SessionUser, id: ObjectId, reason?: string) {
  const { reservations, lots } = await cols();
  const r = await loadForUpdate(id);
  const isOwner = r.userId.equals(user._id);
  if (!isOwner && user.role !== "admin") throw new ApiError(403, "You can only cancel your own bookings.");
  if (r.status !== "confirmed") throw new ApiError(400, `A ${r.status.replace("_", " ")} reservation can't be cancelled.`);
  if (user.role !== "admin" && r.startTime <= new Date()) throw new ApiError(400, "This booking has already started. Ask the attendant to check you out instead.");

  // Conditional update: only succeeds if it is still "confirmed" (no race with check-in).
  const res = await reservations.updateOne(
    { _id: id, status: "confirmed" },
    { $set: { status: "cancelled" }, $push: { statusHistory: { status: "cancelled", at: new Date(), byUserId: user._id, note: reason } } },
  );
  if (res.modifiedCount === 0) throw new ApiError(409, "The reservation changed meanwhile. Refresh and try again.");
  if (!isOwner) {
    const lot = await lots.findOne({ _id: r.lotId });
    await notify([r.userId], "booking_cancelled", `Your booking ${r.bookingCode} at ${lot?.name ?? "the lot"} was cancelled by an admin${reason ? `: ${reason}` : "."}`);
    await audit(user._id, "cancel_reservation", "reservation", r._id, { reason });
  }
}

export async function extendReservation(user: SessionUser, id: ObjectId, newEnd: Date) {
  const { reservations, slots, lots } = await cols();
  const r = await loadForUpdate(id);
  if (!r.userId.equals(user._id) && user.role !== "admin") throw new ApiError(403, "Not your booking.");
  if (!BLOCKING.includes(r.status as (typeof BLOCKING)[number])) throw new ApiError(400, "Only upcoming or current bookings can be extended.");
  if (!(newEnd > r.endTime)) throw new ApiError(400, "The new end time must be later than the current one.");
  const slot = await slots.findOne({ _id: r.slotId });
  const lot = await lots.findOne({ _id: r.lotId });
  if (!slot || !lot) throw new ApiError(404, "Slot not found.");
  checkWindow(lot, r.startTime, newEnd, { allowPastStart: true });

  const base = priceFor(slot, lot, r.startTime, newEnd);
  const client = await getMongoClient();
  const session = client.startSession();
  try {
    await session.withTransaction(async () => {
      await slots.updateOne({ _id: slot._id }, { $inc: { version: 1 } }, { session });
      const clash = await findClash(reservations, slot._id, r.endTime, newEnd, session, r._id);
      if (clash.length) throw new ApiError(409, `Slot ${slot.code} is booked by someone else from ${fmtDateTime(clash[0].startTime)}, so it can't be extended that far.`);
      const upd = await reservations.updateOne(
        { _id: r._id, endTime: r.endTime, status: { $in: BLOCKING } },
        { $set: { endTime: newEnd, "price.base": base, "price.total": base + r.price.overstay } },
        { session },
      );
      if (upd.modifiedCount === 0) throw new ApiError(409, "The reservation changed meanwhile. Refresh and try again.");
    }, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" }, readPreference: "primary" });
  } finally {
    await session.endSession();
  }
  return { endTime: newEnd, price: base };
}

function assertStaffLot(user: SessionUser, r: ReservationDoc) {
  if (user.role === "attendant" && user.assignedLotId && !user.assignedLotId.equals(r.lotId))
    throw new ApiError(403, "This booking is for a different parking lot.");
}

export async function checkIn(user: SessionUser, id: ObjectId) {
  const { reservations } = await cols();
  const r = await loadForUpdate(id);
  assertStaffLot(user, r);
  if (r.kind !== "booking") throw new ApiError(400, "Not a booking.");
  if (r.status !== "confirmed") throw new ApiError(400, `Booking is ${r.status.replace("_", " ")}, so it can't be checked in.`);
  const now = new Date();
  if (now < addMinutes(r.startTime, -RULES.EARLY_CHECKIN_MIN))
    throw new ApiError(400, `Too early. Check-in opens ${RULES.EARLY_CHECKIN_MIN} minutes before ${fmtDateTime(r.startTime)}.`);
  if (now > r.endTime) throw new ApiError(400, "This booking has already ended.");
  const res = await reservations.updateOne(
    { _id: id, status: "confirmed" },
    { $set: { status: "checked_in", checkInAt: now }, $push: { statusHistory: { status: "checked_in", at: now, byUserId: user._id } } },
  );
  if (res.modifiedCount === 0) throw new ApiError(409, "The reservation changed meanwhile. Refresh and try again.");
  await audit(user._id, "check_in", "reservation", r._id, { code: r.bookingCode });
}

export async function checkOut(user: SessionUser, id: ObjectId) {
  const { reservations, slots } = await cols();
  const r = await loadForUpdate(id);
  assertStaffLot(user, r);
  if (r.status !== "checked_in") throw new ApiError(400, "Only checked-in vehicles can be checked out.");
  const now = new Date();
  let overstay = 0;
  const lateMin = minutesBetween(r.endTime, now);
  if (lateMin > 5) {
    const slot = await slots.findOne({ _id: r.slotId });
    const blocks = Math.ceil(lateMin / RULES.STEP_MIN);
    overstay = Math.round(blocks * ((slot?.pricePerHour ?? 0) / 4) * RULES.OVERSTAY_MULTIPLIER);
  }
  const res = await reservations.updateOne(
    { _id: id, status: "checked_in" },
    {
      $set: { status: "completed", checkOutAt: now, "price.overstay": overstay, "price.total": r.price.base + overstay },
      $push: { statusHistory: { status: "completed", at: now, byUserId: user._id, note: overstay ? `Overstay ${lateMin} min` : undefined } },
    },
  );
  if (res.modifiedCount === 0) throw new ApiError(409, "The reservation changed meanwhile. Refresh and try again.");
  await audit(user._id, "check_out", "reservation", r._id, { code: r.bookingCode, overstay });
  return { overstay, total: r.price.base + overstay, lateMin: Math.max(0, lateMin) };
}
