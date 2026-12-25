import type { Interval } from "./types";

export function isEmpty(interval: Interval): boolean {
  return !(interval.start < interval.end);
}

/** The overlap of two intervals, which is empty if they have none. */
export function intersect(a: Interval, b: Interval): Interval {
  return { start: Math.max(a.start, b.start), end: Math.min(a.end, b.end) };
}

/** Sorts intervals and joins any that overlap or touch. */
export function union(intervals: Interval[]): Interval[] {
  const joined: Interval[] = [];
  for (const interval of intervals.filter((i) => !isEmpty(i)).sort((a, b) => a.start - b.start)) {
    const last = joined.at(-1);
    if (last && interval.start <= last.end) last.end = Math.max(last.end, interval.end);
    else joined.push({ ...interval });
  }
  return joined;
}

/**
 * Gives `claimants` the parts of `free` that they cover, and returns those parts along
 * with whatever is still free. Both lists must be sorted and must not overlap themselves.
 */
export function claim<T extends Interval>(
  free: Interval[],
  claimants: T[],
): { taken: T[]; rest: Interval[] } {
  const taken: T[] = [];
  const rest: Interval[] = [];
  let next = 0;
  for (const gap of free) {
    // Claimants that end before this gap cannot matter to later gaps either.
    while (next < claimants.length && claimants[next].end <= gap.start) next++;
    let cursor = gap.start;
    for (let i = next; i < claimants.length && claimants[i].start < gap.end; i++) {
      const covered = { ...claimants[i], ...intersect(claimants[i], gap) };
      if (cursor < covered.start) rest.push({ start: cursor, end: covered.start });
      taken.push(covered);
      cursor = covered.end;
    }
    if (cursor < gap.end) rest.push({ start: cursor, end: gap.end });
  }
  return { taken, rest };
}
