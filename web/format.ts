const LOCALE = "en-IN";

export function money(currency: string, amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return "—";
  try {
    return new Intl.NumberFormat(LOCALE, {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

export function dateLabel(iso: string, timezone?: string, withYear = false): string {
  try {
    return new Intl.DateTimeFormat(LOCALE, {
      timeZone: timezone,
      day: "numeric",
      month: "short",
      ...(withYear ? { year: "numeric" as const } : {}),
    }).format(new Date(`${iso}T12:00:00Z`));
  } catch {
    return iso;
  }
}

export function dateRange(checkIn: string, checkOut: string, timezone?: string): string {
  return `${dateLabel(checkIn, timezone, true)} → ${dateLabel(checkOut, timezone, true)}`;
}

export function nightsLabel(nights: number, travelers: number): string {
  return `${nights} night${nights === 1 ? "" : "s"} · ${travelers} traveller${travelers === 1 ? "" : "s"}`;
}

export function durationLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins === 0 ? `${hours}h` : `${hours}h ${String(mins).padStart(2, "0")}m`;
}

export function localTimezone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

export function relativeTime(iso: string): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return "";
  const diffMinutes = Math.round((then - Date.now()) / 60_000);
  if (Math.abs(diffMinutes) < 1) return "just now";
  if (diffMinutes > 0 && diffMinutes <= 15) return `valid for ${diffMinutes} min`;
  const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: "auto" });
  if (Math.abs(diffMinutes) < 60) return rtf.format(diffMinutes, "minute");
  const hours = Math.round(diffMinutes / 60);
  if (Math.abs(hours) < 24) return rtf.format(hours, "hour");
  return rtf.format(Math.round(hours / 24), "day");
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  const a = Date.parse(`${checkIn}T00:00:00Z`);
  const b = Date.parse(`${checkOut}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Today in IST, so "today" matches the user's Indian calendar day. */
export function todayIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}
