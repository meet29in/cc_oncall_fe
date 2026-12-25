import { claim, union } from "@/engine/intervals";

import type { Range } from "./queries";
import { iso, startOfDay } from "./time";
import type { BoardEntry, Conflict, OnCallFilter, Swap } from "./types";

export const everyone: OnCallFilter = { mine: false, teamIds: [], status: "", query: "" };
export const mine: OnCallFilter = { ...everyone, mine: true };

/** Seven days, starting with the one that `now` is in. */
export const weekFrom = (now: number, zone: string): Range => ({
  from: iso(startOfDay(now, zone)),
  to: iso(startOfDay(now, zone, 7)),
});

/** How far ahead the home page looks for your own shifts. */
export const twoMonthsFrom = (now: number, zone: string): Range => ({
  from: iso(startOfDay(now, zone)),
  to: iso(startOfDay(now, zone, 60)),
});

/** Whether someone takes turns in a schedule, or is covering part of it. */
export function isIn(entry: BoardEntry, userId: string): boolean {
  return (
    entry.memberIds.includes(userId) ||
    entry.current?.userId === userId ||
    entry.next?.userId === userId ||
    entry.timeline.some((shift) => shift.userId === userId)
  );
}

export interface Subject {
  entry: BoardEntry;
  teamId: string;
  /** Everything a search should find this schedule by. */
  text: string;
}

export function matches({ entry, teamId, text }: Subject, filter: OnCallFilter, userId: string): boolean {
  if (filter.mine && !isIn(entry, userId)) return false;
  if (filter.teamIds.length > 0 && !filter.teamIds.includes(teamId)) return false;
  if (filter.status === "on_call_now" && entry.current?.userId !== userId) return false;
  if (filter.status === "has_gaps" && entry.gaps.length === 0) return false;
  const haystack = text.toLowerCase();
  return filter.query.toLowerCase().split(/\s+/).every((word) => haystack.includes(word));
}

export function sameFilter(a: OnCallFilter, b: OnCallFilter): boolean {
  const key = (f: OnCallFilter) => JSON.stringify([f.mine, f.teamIds.toSorted(), f.status, f.query.trim().toLowerCase()]);
  return key(a) === key(b);
}

export interface Uncovered {
  conflict: Conflict;
  start: number;
  end: number;
}

/** The parts of someone's shifts that fall in their time off, less what they have already asked a teammate to take. */
export function needsCover(conflicts: Conflict[], swaps: Swap[], userId: string): Uncovered[] {
  return conflicts
    .filter((conflict) => conflict.userId === userId)
    .flatMap((conflict) => {
      const asked = swaps
        .filter((s) => s.status === "pending" && s.requesterId === userId && s.scheduleId === conflict.scheduleId)
        .map((s) => ({ start: Date.parse(s.give.start), end: Date.parse(s.give.end) }));
      const shift = { start: Date.parse(conflict.start), end: Date.parse(conflict.end) };
      return claim([shift], union(asked)).rest.map((left) => ({ conflict, ...left }));
    });
}
