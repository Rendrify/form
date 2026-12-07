// Dates are "YYYY-MM-DD" strings for a day in Stockholm. Day arithmetic is
// done in UTC on those strings so the device's own timezone never shifts them.

export const TIME_ZONE = "Europe/Stockholm";
export const LOCALE = "sv-SE";

export const pad = (n: number) => String(n).padStart(2, "0");

const parts = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Wall-clock date and time in Stockholm for an instant. */
export function stockholm(at: number | Date = Date.now()): { date: string; hour: number; minute: number } {
  const p = Object.fromEntries(parts.formatToParts(new Date(at)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) % 24, minute: Number(p.minute) };
}

/**
 * The day you are "living in". Until `dayStartHour` in the morning it is still
 * yesterday, so the evening routine at 00:30 counts towards the day before.
 */
export function logicalDay(at: number | Date = Date.now(), dayStartHour = 4): string {
  const s = stockholm(at);
  return s.hour < dayStartHour ? addDays(s.date, -1) : s.date;
}

function utc(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDays(iso: string, n: number): string {
  const d = utc(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function diffDays(a: string, b: string): number {
  return Math.round((utc(a).getTime() - utc(b).getTime()) / 864e5);
}

/** Monday = 0 … Sunday = 6 */
export function weekday(iso: string): number {
  return (utc(iso).getUTCDay() + 6) % 7;
}

export const WEEKDAYS = ["Mån", "Tis", "Ons", "Tor", "Fre", "Lör", "Sön"];
export const WEEKDAYS_LONG = ["måndag", "tisdag", "onsdag", "torsdag", "fredag", "lördag", "söndag"];

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A number with a Swedish decimal comma. */
export const decimal = (n: number, digits = 1) => n.toFixed(digits).replace(".", ",");

export function fmt(iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }): string {
  return utc(iso).toLocaleDateString(LOCALE, { ...opts, timeZone: "UTC" });
}

export function fmtLong(iso: string): string {
  return capitalize(fmt(iso, { weekday: "long", day: "numeric", month: "long" }));
}

export function relDay(iso: string, today: string): string {
  const d = diffDays(iso, today);
  if (d === 0) return "i dag";
  if (d === -1) return "i går";
  if (d === 1) return "i morgon";
  if (d > 1 && d < 7) return WEEKDAYS_LONG[weekday(iso)];
  return fmt(iso, { day: "numeric", month: "short", year: iso.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric" });
}

/** Stockholm clock time, "HH:MM". */
export function fmtTime(at: number): string {
  const s = stockholm(at);
  return `${pad(s.hour)}:${pad(s.minute)}`;
}

export function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}
