import { DateTime } from "luxon";

import type { Interval } from "@/engine/types";
import { inZone } from "@/lib/time";

export const views = ["day", "week", "month"] as const;
export type View = (typeof views)[number];

/** A calendar date, such as "2026-12-25". What instant it starts at depends on the zone. */
export type DateKey = string;

export const dateKey = (t: number, zone: string): DateKey => inZone(t, zone).toFormat("yyyy-MM-dd");

/**
 * What a view shows. A week is seven days from the chosen one, because what comes next
 * matters more than Monday does. A month is the calendar month.
 */
export function rangeOf(view: View, date: DateKey, zone: string): Interval {
  const day = DateTime.fromISO(date, { zone }).startOf("day");
  const start = view === "month" ? day.startOf("month") : day;
  const end = start.plus({ day: { days: 1 }, week: { days: 7 }, month: { months: 1 } }[view]);
  return { start: start.toMillis(), end: end.toMillis() };
}

/** The date to look at after pressing next or previous. */
export function move(view: View, date: DateKey, by: 1 | -1): DateKey {
  const day = DateTime.fromISO(date, { zone: "UTC" });
  return day.plus({ day: { days: by }, week: { days: 7 * by }, month: { months: by } }[view]).toFormat("yyyy-MM-dd");
}

/** "Friday 25 December 2026", "25 – 31 December 2026" or "December 2026". */
export function titleOf(view: View, range: Interval, zone: string): string {
  const first = inZone(range.start, zone);
  const last = inZone(range.end - 1, zone);
  if (view === "day") return first.toFormat("cccc d LLLL yyyy");
  if (view === "month") return first.toFormat("LLLL yyyy");
  if (first.hasSame(last, "month")) return `${first.day} – ${last.toFormat("d LLLL yyyy")}`;
  return `${first.toFormat(first.year === last.year ? "d LLL" : "d LLL yyyy")} – ${last.toFormat("d LLL yyyy")}`;
}
