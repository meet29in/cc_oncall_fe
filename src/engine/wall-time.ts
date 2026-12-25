import { IANAZone } from "luxon";

import type { Instant } from "./types";

/**
 * What a clock on the wall reads, with no timezone attached. It is held as the epoch
 * milliseconds that reading would have in UTC, so adding an hour moves the clock face
 * and says nothing about elapsed time.
 */
export type WallTime = number;

const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** Reads a date like "2026-01-05" and a time like "09:00". */
export function wallTime(date: string, time: string): WallTime {
  const wall = Date.parse(`${date}T${time}:00Z`);
  if (Number.isNaN(wall)) throw new RangeError(`"${date} ${time}" is not a date and time`);
  return wall;
}

/** Reads a time like "09:00" as milliseconds since midnight. */
export function timeOfDay(time: string): number {
  return wallTime("1970-01-01", time);
}

export function startOfDay(wall: WallTime): WallTime {
  return wall - mod(wall, DAY);
}

/** 1 for Monday to 7 for Sunday. */
export function isoWeekday(wall: WallTime): number {
  // The Unix epoch was a Thursday.
  return mod(startOfDay(wall) / DAY + 3, 7) + 1;
}

function offsetAt(t: Instant, zone: IANAZone): number {
  return zone.offset(t) * MINUTE;
}

/** What clocks in the zone read at an instant. */
export function wallTimeAt(t: Instant, zone: IANAZone): WallTime {
  return t + offsetAt(t, zone);
}

/**
 * The first moment at which clocks in the zone read `wall` or later.
 *
 * This settles both daylight-saving edge cases. A reading that is skipped when clocks
 * go forward happens at the jump, and one that occurs twice when clocks go back happens
 * the first time. It also means a later reading never maps to an earlier moment, which
 * is what lets consecutive shifts meet exactly.
 */
export function instantOf(wall: WallTime, zone: IANAZone): Instant {
  // No zone is 26 hours from UTC, so clocks have yet to reach `wall` at this point.
  const before = offsetAt(wall - 26 * HOUR, zone);
  const reached = wall - before;
  const after = offsetAt(reached, zone);
  if (after === before) return reached;

  // Clocks changed on the way there, so they reach `wall` on the new offset instead.
  const reachedAfterChange = wall - after;
  if (offsetAt(reachedAfterChange, zone) === after) return reachedAfterChange;

  // The change jumped straight over `wall`. Close in on the moment it happened.
  let old = reachedAfterChange;
  let changed = reached;
  while (changed - old > 1) {
    const middle = Math.floor((old + changed) / 2);
    if (offsetAt(middle, zone) === after) changed = middle;
    else old = middle;
  }
  return changed;
}

/** The remainder with the sign of the divisor, so it stays in [0, m). */
export function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}
