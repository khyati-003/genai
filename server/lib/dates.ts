/**
 * Date and timezone helpers. All arithmetic uses UTC day counts so that DST
 * changes in a destination never shift the number of nights.
 */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [, y, m, d] = match;
  const year = Number(y);
  const month = Number(m);
  const day = Number(d);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

export function todayIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y!, (m ?? 1) - 1, d));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  const a = Date.parse(`${checkIn}T00:00:00Z`);
  const b = Date.parse(`${checkOut}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}

export function formatDate(iso: string, timezone: string, opts: Intl.DateTimeFormatOptions = {}): string {
  const date = new Date(`${iso}T12:00:00Z`);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    day: "numeric",
    month: "short",
    year: "numeric",
    ...opts,
  }).format(date);
}

export function formatWeekday(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: timezone, weekday: "long" }).format(
    new Date(`${iso}T12:00:00Z`),
  );
}

/** e.g. "GMT+1" or "GMT+5:30" for the destination on that date. */
export function offsetLabel(timezone: string, iso: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    timeZoneName: "shortOffset",
    day: "2-digit",
  }).formatToParts(new Date(`${iso}T12:00:00Z`));
  const name = parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT";
  return name.replace("UTC", "GMT");
}

function offsetMinutes(timezone: string, iso: string): number {
  const label = offsetLabel(timezone, iso);
  const match = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(label);
  if (!match) return 0;
  const sign = match[1] === "-" ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3] ?? 0));
}

/** Human phrase such as "3 hours ahead of your timezone" or "same clock time". */
export function timeDifference(destination: string, origin: string | null, iso: string): string | null {
  if (!origin || origin === destination) return null;
  let diff: number;
  try {
    diff = offsetMinutes(destination, iso) - offsetMinutes(origin, iso);
  } catch {
    return null;
  }
  if (diff === 0) return "same clock time as your timezone";
  const abs = Math.abs(diff);
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  const amount = minutes ? `${hours}h ${minutes}m` : `${hours} hour${hours === 1 ? "" : "s"}`;
  return `${amount} ${diff > 0 ? "ahead of" : "behind"} your timezone`;
}

/** Current local time in a destination, used for the itinerary note. */
export function localTimeNow(timezone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(now);
}
