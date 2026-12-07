// All dates are local "YYYY-MM-DD" strings. Parsing them with `new Date(str)`
// would treat them as UTC and shift days in some timezones, so we never do.

export const pad = (n: number) => String(n).padStart(2, "0");

export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromISO(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** The day the user is "living in". Before `dayStartHour` it is still yesterday. */
export function logicalToday(dayStartHour = 4, now = new Date()): string {
  const d = new Date(now);
  d.setHours(d.getHours() - dayStartHour);
  return toISO(d);
}

export function addDays(iso: string, n: number): string {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function diffDays(a: string, b: string): number {
  return Math.round((fromISO(a).getTime() - fromISO(b).getTime()) / 864e5);
}

/** Monday = 0 */
export function weekdayIndex(iso: string): number {
  return (fromISO(iso).getDay() + 6) % 7;
}

export function startOfWeek(iso: string): string {
  return addDays(iso, -weekdayIndex(iso));
}

export const WEEKDAYS = ["Mån", "Tis", "Ons", "Tor", "Fre", "Lör", "Sön"];

export const LOCALE = "sv-SE";

/** Swedish writes weekdays and months in lower case, except where they start a line. */
export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A number with a Swedish decimal comma. */
export const decimal = (n: number, digits = 1) => n.toFixed(digits).replace(".", ",");

export function fmt(iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }): string {
  return fromISO(iso).toLocaleDateString(LOCALE, opts);
}

export function fmtLong(iso: string): string {
  return capitalize(fmt(iso, { weekday: "long", day: "numeric", month: "long" }));
}

export function relDay(iso: string, today: string): string {
  const d = diffDays(iso, today);
  if (d === 0) return "I dag";
  if (d === -1) return "I går";
  if (d === 1) return "I morgon";
  return fmt(iso, { day: "numeric", month: "short", year: fromISO(iso).getFullYear() === fromISO(today).getFullYear() ? undefined : "numeric" });
}

export function fmtTime(ts: number): string {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}
