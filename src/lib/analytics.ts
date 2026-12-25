import type { Range } from "./queries";
import { DAY, MINUTE, inZone, iso, length } from "./time";
import type { EngineerLoad } from "./types";

/** Stretches of time to look back over. Weeks start on Monday, as they do in the charts. */
export const periods = {
  "4w": { label: "Last 4 weeks", before: "the 4 weeks before", weeks: 4 },
  "12w": { label: "Last 12 weeks", before: "the 12 weeks before", weeks: 12 },
  "26w": { label: "Last 26 weeks", before: "the 26 weeks before", weeks: 26 },
  "this-month": { label: "This month", before: "last month up to this day", weeks: 0 },
  "last-month": { label: "Last month", before: "the month before", weeks: 0 },
} as const;

export type Period = keyof typeof periods;

export const isPeriod = (value: string | null): value is Period => value !== null && Object.hasOwn(periods, value);

/**
 * When a period runs from and to, and the stretch just before it to compare with. Both
 * cover the same days of the week or of the month, because weekends are quieter and an
 * unfinished period should not be held against a full one.
 */
export function rangesOf(period: Period, now: number, zone: string): { range: Range; before: Range } {
  const today = inZone(now, zone);
  const { weeks } = periods[period];
  const step = weeks > 0 ? { weeks } : { months: 1 };
  let start = weeks > 0 ? today.startOf("week").minus({ weeks: weeks - 1 }) : today.startOf("month");
  let end = today;
  if (period === "last-month") [start, end] = [start.minus({ months: 1 }), start];
  const range = (from: typeof start, to: typeof end): Range => ({ from: iso(from.toMillis()), to: iso(to.toMillis()) });
  return { range: range(start, end), before: range(start.minus(step), end.minus(step)) };
}

/** The Mondays of every week a range touches, such as "2026-12-21", so that quiet weeks show up as well. */
export function weeksIn({ from, to }: Range, zone: string): string[] {
  const weeks: string[] = [];
  for (let monday = inZone(from, zone).startOf("week"); monday.toMillis() < Date.parse(to); monday = monday.plus({ weeks: 1 })) weeks.push(monday.toFormat("yyyy-MM-dd"));
  return weeks;
}

/** "3 min quicker than", or null when one of the two periods has nothing to compare. Times are in seconds. */
export function comparePace(seconds: number | null, before: number | null): string | null {
  if (seconds === null || before === null) return null;
  const difference = Math.abs(seconds - before);
  if (difference < before * 0.05 || difference < 1) return "About the same as";
  return `${length(difference * 1000)} ${seconds < before ? "quicker" : "slower"} than`;
}

/** "12 more than" */
export function compareCount(count: number, before: number): string {
  if (count === before) return "The same as";
  return `${Math.abs(count - before)} ${count > before ? "more" : "fewer"} than`;
}

/** The hour kinds in the order they are stacked: first the ones that cost people something. */
export const hourKinds = [
  { key: "offHours", label: "Off hours", color: "bg-chart-off-hours" },
  { key: "weekendHours", label: "Weekends", color: "bg-chart-weekend" },
  { key: "businessHours", label: "Business hours", color: "bg-chart-business" },
] as const satisfies { key: keyof EngineerLoad; label: string; color: string }[];

export type Averages = Record<Exclude<keyof EngineerLoad, "userId">, number>;

export interface Fairness {
  /** Whoever was on call at all. People who were only paged do not pull the average down. */
  people: number;
  average: Averages;
  most: EngineerLoad;
  /** How many times the average the most loaded person carried. */
  ratio: number;
  /** The part of all hours that fell outside business hours, from 0 to 1. */
  unsocial: number;
}

export function fairness(engineers: EngineerLoad[]): Fairness | null {
  const onCall = engineers.filter((e) => e.totalHours > 0);
  if (onCall.length === 0) return null;
  const mean = (key: keyof Averages) => onCall.reduce((sum, e) => sum + e[key], 0) / onCall.length;
  const average: Averages = {
    totalHours: mean("totalHours"), offHours: mean("offHours"), weekendHours: mean("weekendHours"), businessHours: mean("businessHours"),
    shifts: mean("shifts"), pages: mean("pages"), nightPages: mean("nightPages"),
  };
  const most = onCall.reduce((a, b) => (b.totalHours > a.totalHours ? b : a));
  return {
    people: onCall.length, average, most,
    ratio: most.totalHours / average.totalHours,
    unsocial: (average.offHours + average.weekendHours) / average.totalHours,
  };
}

const steps = [1, 2, 5, 10, 15, 30, 60, 120, 180, 360, 720].map((minutes) => (minutes * MINUTE) / 1000);

/** Up to five round values, in seconds, for an axis that starts at zero and has to reach `most`. */
export function durationTicks(most: number): number[] {
  const day = DAY / 1000;
  const step = steps.find((s) => most <= s * 4) ?? Math.ceil(most / 4 / day) * day;
  return Array.from({ length: Math.max(1, Math.ceil(most / step)) + 1 }, (_, i) => i * step);
}
