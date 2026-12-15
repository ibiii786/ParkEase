// Business rules for reservations. Change them here and the whole app follows.
export const RULES = {
  STEP_MIN: 15, // bookings start/end on 15-minute boundaries
  MIN_DURATION_MIN: 30,
  MAX_DURATION_MIN: 12 * 60,
  MAX_ADVANCE_DAYS: 7,
  MAX_ACTIVE_PER_USER: 3, // upcoming + current bookings per driver
  HOLD_MIN: 5, // a selected slot is held this long while the driver confirms
  NO_SHOW_GRACE_MIN: 15, // not checked in this long after start => no_show
  EARLY_CHECKIN_MIN: 15, // may check in this early
  OVERSTAY_MULTIPLIER: 1.5, // late check-out charged at 1.5x the hourly rate
} as const;

// Pakistan Standard Time, UTC+5, no daylight saving.
export const TIMEZONE = "Asia/Karachi";
export const TZ_OFFSET_MIN = 5 * 60;

export const SLOT_TYPES = ["car", "bike", "ev", "disabled", "vip"] as const;
export const VEHICLE_TYPES = ["car", "bike", "ev"] as const;
export const ROLES = ["driver", "attendant", "admin"] as const;
export const STATUSES = ["confirmed", "checked_in", "completed", "cancelled", "no_show"] as const;
/** Reservations in these states occupy their slot and take part in the overlap check. */
export const BLOCKING_STATUSES = ["confirmed", "checked_in"] as const;

export type SlotType = (typeof SLOT_TYPES)[number];
export type VehicleType = (typeof VEHICLE_TYPES)[number];
export type Role = (typeof ROLES)[number];
export type ReservationStatus = (typeof STATUSES)[number];

/** Which slot types a vehicle may park in. */
export const ALLOWED_SLOTS: Record<VehicleType, SlotType[]> = {
  car: ["car", "disabled", "vip"],
  ev: ["ev", "car", "disabled", "vip"],
  bike: ["bike"],
};
