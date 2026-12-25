import { DateTime, Duration } from "luxon";

/*
 * Every instant in the app is UTC, either an ISO string from the API or epoch
 * milliseconds. These functions are where instants become clock times, and each one has
 * to be told the timezone.
 */
export type TimeLike = string | number;

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export const toMillis = (t: TimeLike): number => (typeof t === "number" ? t : Date.parse(t));

export function inZone(t: TimeLike, zone: string): DateTime {
  return DateTime.fromMillis(toMillis(t), { zone, locale: "en-GB" });
}

/** "09:00" */
export const clock = (t: TimeLike, zone: string) => inZone(t, zone).toFormat("HH:mm");

/** "Mon 28 Dec" */
export const day = (t: TimeLike, zone: string) => inZone(t, zone).toFormat("ccc d LLL");

/** "Mon 28 Dec, 09:00" */
export const dayAndClock = (t: TimeLike, zone: string) => inZone(t, zone).toFormat("ccc d LLL, HH:mm");

/** Like dayAndClock, but with "tomorrow" where it applies, and just "09:00" for today. */
export function nearDayAndClock(t: TimeLike, zone: string, now: number): string {
  const then = inZone(t, zone);
  const days = then.startOf("day").diff(inZone(now, zone).startOf("day"), "days").days;
  if (days === 0) return then.toFormat("HH:mm");
  const name = { [-1]: "yesterday", 1: "tomorrow" }[Math.round(days)];
  return `${name ?? then.toFormat("ccc d LLL")}, ${then.toFormat("HH:mm")}`;
}

/** "Mon 28 Dec, 09:00 – 17:00", naming the second day only if it is a different one. */
export function span(start: TimeLike, end: TimeLike, zone: string): string {
  const sameDay = inZone(start, zone).hasSame(inZone(end, zone), "day");
  return `${dayAndClock(start, zone)} – ${sameDay ? clock(end, zone) : dayAndClock(end, zone)}`;
}

/** A length of time to its two largest units, such as "2 d 4 h" or "45 min". */
export function length(ms: number): string {
  if (ms < MINUTE) return `${Math.max(0, Math.round(ms / 1000))} s`;
  const { days, hours, minutes } = Duration.fromMillis(Math.round(ms / MINUTE) * MINUTE).shiftTo("days", "hours", "minutes");
  if (days > 0) return [`${days} d`, hours > 0 && `${hours} h`].filter(Boolean).join(" ");
  if (hours > 0) return [`${hours} h`, minutes > 0 && `${minutes} min`].filter(Boolean).join(" ");
  return `${minutes} min`;
}

/** "in 45 min" or "2 h ago" */
export function relative(t: TimeLike, now: number): string {
  const ms = toMillis(t) - now;
  if (Math.abs(ms) < MINUTE) return "now";
  return ms > 0 ? `in ${length(ms)}` : `${length(-ms)} ago`;
}

/** "New York, UTC−5" */
export function zoneName(zone: string, t: TimeLike): string {
  if (zone === "UTC") return "UTC";
  return `${zoneCity(zone)}, ${zoneOffset(zone, t)}`;
}

/** "New York" */
export const zoneCity = (zone: string) => (zone.split("/").at(-1) ?? zone).replaceAll("_", " ");

/** "UTC−5" or "UTC+5:30" */
export function zoneOffset(zone: string, t: TimeLike): string {
  const { offset } = inZone(t, zone);
  if (offset === 0) return "UTC";
  const [hours, minutes] = [Math.floor(Math.abs(offset) / 60), Math.abs(offset) % 60];
  return `UTC${offset < 0 ? "−" : "+"}${hours}${minutes ? `:${String(minutes).padStart(2, "0")}` : ""}`;
}

/** Midnight at the start of the day that `t` falls on in the zone, plus some days. */
export function startOfDay(t: TimeLike, zone: string, plusDays = 0): number {
  return inZone(t, zone).startOf("day").plus({ days: plusDays }).toMillis();
}

/** The value a datetime-local input needs, and back again. */
export const toLocalInput = (t: TimeLike, zone: string) => inZone(t, zone).toFormat("yyyy-MM-dd'T'HH:mm");
export function fromLocalInput(value: string, zone: string): number | null {
  const parsed = DateTime.fromISO(value, { zone });
  return parsed.isValid ? parsed.toMillis() : null;
}

export const iso = (t: number) => new Date(t).toISOString();
