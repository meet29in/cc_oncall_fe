import { claim } from "@/engine/intervals";
import type { Interval, Segment } from "@/engine/types";
import { HOUR, inZone } from "@/lib/time";
import type { Shift, Span } from "@/lib/types";

/** Where an interval sits in a range, in percent and clipped to it, or null if outside. */
export function place(item: Interval, range: Interval): { left: number; width: number } | null {
  const start = Math.max(item.start, range.start);
  const end = Math.min(item.end, range.end);
  if (start >= end) return null;
  const scale = 100 / (range.end - range.start);
  return { left: (start - range.start) * scale, width: (end - start) * scale };
}

export const overlaps = (a: Interval, b: Interval) => a.start < b.end && a.end > b.start;

export const placeStyle = ({ left, width }: { left: number; width: number }) => ({ left: `${left}%`, width: `${width}%` });

/**
 * The calendar days in a range. The day clocks change is 23 or 25 hours long, and is
 * drawn that much narrower or wider, so bars and grid lines always agree.
 */
export function daysIn(range: Interval, zone: string): Interval[] {
  const days: Interval[] = [];
  for (let start = inZone(range.start, zone).startOf("day"); start.toMillis() < range.end; start = start.plus({ days: 1 })) {
    days.push({ start: start.toMillis(), end: start.plus({ days: 1 }).toMillis() });
  }
  return days;
}

/** The hours in a range, counted in real time, so a day when clocks change has 23 or 25. */
export function hoursIn(range: Interval): Interval[] {
  const hours: Interval[] = [];
  for (let start = range.start; start < range.end; start += HOUR) hours.push({ start, end: start + HOUR });
  return hours;
}

/** The nearest clock time that is a whole number of `minutes` past midnight. */
export function snap(t: number, zone: string, minutes: number): number {
  const local = inZone(t, zone);
  const nearest = Math.round((local.hour * 60 + local.minute + local.second / 60) / minutes) * minutes;
  return local
    .startOf("day")
    .plus({ days: Math.floor(nearest / 1440) })
    .set({ hour: Math.floor((nearest % 1440) / 60), minute: nearest % 60 })
    .toMillis();
}

/**
 * Cuts one layer's segments into the parts that are in the final schedule, and those
 * that something higher up covers.
 */
export function splitByOutcome(row: Segment[], final: Segment[]): (Segment & { wins: boolean })[] {
  return row.flatMap((segment) => {
    const won = final.filter((f) => f.source !== null && f.source.id === segment.source?.id);
    const { taken, rest } = claim([segment], won);
    return [
      ...taken.map(({ start, end }) => ({ ...segment, start, end, wins: true })),
      ...rest.map(({ start, end }) => ({ ...segment, start, end, wins: false })),
    ].sort((a, b) => a.start - b.start);
  });
}

export const toInterval = <T extends Span>(span: T) => ({ ...span, start: Date.parse(span.start), end: Date.parse(span.end) });

/** Shifts from the API, as the engine's segments. */
export const toSegments = (shifts: Shift[]): Segment[] => shifts.map(toInterval);
