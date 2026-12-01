/**
 * Sky-time date helpers.
 *
 * Sky resets at 00:00 America/Los_Angeles, so every date in this app is a
 * "wall clock date in Los Angeles" stored as a `YYYY-MM-DD` string. Strings
 * compare correctly with `<`/`>` and never drift between server and client the
 * way `Date` objects do, which is why nothing here ever returns a `Date`.
 */

export const SKY_TIME_ZONE = "America/Los_Angeles";

/** Length of a travelling-spirit visit: Thursday reset to Sunday night, 4 days. */
export const TRAVELING_VISIT_DAYS = 4;

/** Days between two travelling-spirit visits. */
export const TRAVELING_GAP_DAYS = 14;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const skyDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: SKY_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's date in Sky time, `YYYY-MM-DD`. */
export function skyToday(now: Date = new Date()): string {
  return skyDateFormatter.format(now);
}

function toUtcMillis(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

function fromUtcMillis(millis: number): string {
  return new Date(millis).toISOString().slice(0, 10);
}

export function isDateString(value: string): boolean {
  return DATE_PATTERN.test(value) && !Number.isNaN(toUtcMillis(value));
}

/** Adds (or subtracts) whole days, staying in calendar space. */
export function addDays(date: string, days: number): string {
  return fromUtcMillis(toUtcMillis(date) + days * 86_400_000);
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMillis(to) - toUtcMillis(from)) / 86_400_000);
}

/** `-1`, `0` or `1`; safe for `Array.prototype.sort`. */
export function compareDates(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/** True when `date` is inside `[start, end]`, both inclusive. */
export function isWithin(date: string, start: string, end: string): boolean {
  return compareDates(date, start) >= 0 && compareDates(date, end) <= 0;
}

/** Last day of a travelling-spirit visit that starts on `start`. */
export function travelingSpiritEnd(start: string): string {
  return addDays(start, TRAVELING_VISIT_DAYS - 1);
}

/**
 * Next visit start after `lastStart`, rolling forward by whole periods until it
 * is not in the past. `lastStart` is the last known visit from the dataset.
 */
export function nextTravelingStart(lastStart: string, today: string = skyToday()): string {
  let start = addDays(lastStart, TRAVELING_GAP_DAYS);
  while (compareDates(start, today) < 0) start = addDays(start, TRAVELING_GAP_DAYS);
  return start;
}

/** `MM/DD`, for compact labels. */
export function shortDate(date: string): string {
  return date.slice(5).replace("-", "/");
}

/** `M月D日` style label used in Chinese copy. */
export function formatSkyDate(date: string): string {
  const [, month, day] = date.split("-");
  return `${Number(month)}月${Number(day)}日`;
}
