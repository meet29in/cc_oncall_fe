import { IANAZone } from "luxon";

import { claim, intersect, isEmpty, union } from "./intervals";
import type { Interval, Layer, Restriction, Segment } from "./types";
import { DAY, HOUR, instantOf, isoWeekday, mod, startOfDay, timeOfDay, wallTime, wallTimeAt } from "./wall-time";

/**
 * The shifts one layer contributes within a range.
 *
 * A shift's length is measured on the clock face, so a 09:00 handoff stays at 09:00 all
 * year and the shift that spans a daylight-saving change is an hour longer or shorter.
 */
export function layerSegments(layer: Layer, range: Interval): Segment[] {
  const { members } = layer;
  const length = layer.shiftLength * (layer.shiftUnit === "days" ? DAY : HOUR);
  const active = intersect(range, {
    start: Date.parse(layer.effectiveFrom),
    end: layer.effectiveUntil === null ? Infinity : Date.parse(layer.effectiveUntil),
  });
  if (isEmpty(active) || members.length === 0 || !(length > 0)) return [];

  const zone = IANAZone.create(layer.timezone);
  const anchor = wallTime(layer.anchorDate, layer.handoffTime);

  const shifts: Segment[] = [];
  let start = active.start;
  // In the hour after clocks go back, this can be a shift that has already ended. It is
  // never a later one, so counting up from it misses nothing.
  let shift = Math.floor((wallTimeAt(start, zone) - anchor) / length);
  for (; start < active.end; shift++) {
    const end = Math.min(instantOf(anchor + (shift + 1) * length, zone), active.end);
    if (end <= start) continue; // already over, or lost inside a skipped hour
    shifts.push({
      start,
      end,
      userId: members[mod(shift, members.length)],
      source: { kind: "layer", id: layer.id, shift },
    });
    start = end;
  }
  if (layer.restrictions.length === 0) return shifts;
  return claim(windows(layer.restrictions, zone, active), shifts).taken;
}

/** The parts of a range that fall inside any of the restrictions, sorted and disjoint. */
export function windows(restrictions: Restriction[], zone: IANAZone, range: Interval): Interval[] {
  // One day either side: yesterday's window may still be open, and clocks that have gone
  // back can read a day earlier than windows that have already opened.
  const first = startOfDay(wallTimeAt(range.start, zone)) - DAY;
  const last = wallTimeAt(range.end, zone) + DAY;

  const open: Interval[] = [];
  for (let day = first; day <= last; day += DAY) {
    for (const { days, start, end } of restrictions) {
      if (!days.includes(isoWeekday(day))) continue;
      const opens = day + timeOfDay(start);
      const closes = day + timeOfDay(end);
      open.push(
        intersect(range, {
          start: instantOf(opens, zone),
          end: instantOf(closes > opens ? closes : closes + DAY, zone),
        }),
      );
    }
  }
  return union(open);
}
