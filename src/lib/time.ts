import { RULES, TIMEZONE, TZ_OFFSET_MIN } from "./config";

const MIN = 60_000;

/** Wall-clock parts of a date in Pakistan time. */
export function pkParts(d: Date) {
  const s = new Date(d.getTime() + TZ_OFFSET_MIN * MIN);
  return {
    year: s.getUTCFullYear(),
    month: s.getUTCMonth() + 1,
    day: s.getUTCDate(),
    minuteOfDay: s.getUTCHours() * 60 + s.getUTCMinutes(),
    dateKey: s.toISOString().slice(0, 10),
  };
}

/** Midnight (Pakistan time) of the day containing `d`, as a UTC Date. */
export function pkStartOfDay(d: Date): Date {
  return pkDate(pkParts(d).dateKey);
}

/** Parse "2026-12-20" as midnight Pakistan time. */
export function pkDate(dateKey: string): Date {
  return new Date(`${dateKey}T00:00:00+05:00`);
}

export function hhmmToMin(s: string): number {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
}

export function minutesBetween(a: Date, b: Date) {
  return Math.round((b.getTime() - a.getTime()) / MIN);
}

export function addMinutes(d: Date, m: number) {
  return new Date(d.getTime() + m * MIN);
}

/** Half-open ranges [aS, aE) and [bS, bE) overlap iff aS < bE && aE > bS. */
export function overlaps(aS: Date, aE: Date, bS: Date, bE: Date) {
  return aS < bE && aE > bS;
}

export function isOnStep(d: Date) {
  return d.getTime() % (RULES.STEP_MIN * MIN) === 0;
}

export function fmtTime(d: Date | string) {
  return new Date(d).toLocaleTimeString("en-PK", { timeZone: TIMEZONE, hour: "numeric", minute: "2-digit" });
}

export function fmtDate(d: Date | string) {
  return new Date(d).toLocaleDateString("en-PK", { timeZone: TIMEZONE, weekday: "short", day: "numeric", month: "short" });
}

export function fmtDateTime(d: Date | string) {
  return `${fmtDate(d)}, ${fmtTime(d)}`;
}
