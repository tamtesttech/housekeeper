/**
 * Timezone helpers built on the platform Intl API (no extra dependency).
 * Dates are stored in the database as UTC instants; a household's timezone
 * decides what "the due date" and "10pm" mean.
 */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Offset (ms) of `timeZone` from UTC at the given instant. */
function offsetAt(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(instant));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(instant / 1000) * 1000;
}

/**
 * Convert a wall-clock date and time in `timeZone` to a UTC Date.
 * e.g. ("2026-11-02", "22:00", "Europe/Helsinki") -> 2026-11-02T20:00:00Z
 *
 * For a time skipped by a DST jump (e.g. 03:30 on the spring-forward day),
 * the result lands just after the gap.
 */
export function zonedTimeToUtc(date: string, time: string, timeZone: string): Date {
  if (!DATE_RE.test(date)) throw new Error(`Invalid date "${date}", expected YYYY-MM-DD`);
  if (!TIME_RE.test(time)) throw new Error(`Invalid time "${time}", expected HH:MM`);
  if (!isValidTimeZone(timeZone)) throw new Error(`Unknown time zone "${timeZone}"`);

  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const wallAsUtc = Date.UTC(y, m - 1, d, hh, mm);

  let guess = wallAsUtc - offsetAt(wallAsUtc, timeZone);
  const corrected = wallAsUtc - offsetAt(guess, timeZone);
  if (corrected !== guess) guess = corrected;
  return new Date(guess);
}

/** The calendar date (YYYY-MM-DD) of `instant` as seen in `timeZone`. */
export function localDate(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}
