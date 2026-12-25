import * as fc from "fast-check";

import type { Interval, Layer, Override } from "../types";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** Zones whose rules have been the same for years, so every timezone database agrees. */
export const settledZones = [
  "UTC", "America/New_York", "America/Los_Angeles", "America/St_Johns", "America/Sao_Paulo",
  "Europe/London", "Europe/Paris", "Asia/Kolkata", "Asia/Kathmandu", "Asia/Singapore", "Asia/Tokyo",
  "Australia/Lord_Howe", "Australia/Sydney", "Pacific/Auckland", "Pacific/Chatham", "Atlantic/Azores",
];

/**
 * Zones that changed their rules in 2026, or often do. What an engine should answer for
 * these depends on how new the timezone data under it is.
 */
export const unsettledZones = ["Africa/Casablanca", "America/Havana", "America/Vancouver", "Asia/Beirut"];

/** Mostly nights when clocks change somewhere, because that is where bugs live. */
const moments = [
  "2026-03-08T07:00Z", "2026-03-29T01:00Z", "2026-04-04T15:00Z", "2026-09-26T14:00Z",
  "2026-10-25T01:00Z", "2026-11-01T06:00Z", "2026-06-15T00:00Z",
].map((iso) => Date.parse(iso));

const iso = (t: number) => new Date(t).toISOString();
const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const user = fc.constantFrom("alice", "bob", "carol", "dan", "erin");
const minutes = (min: number, max: number) => fc.integer({ min, max }).map((n) => n * MINUTE);

const restriction = fc.record({
  days: fc.subarray([1, 2, 3, 4, 5, 6, 7]),
  start: fc.integer({ min: 0, max: 47 }).map((n) => clock(n * 30)),
  end: fc.integer({ min: 0, max: 47 }).map((n) => clock(n * 30)),
});

const layer = (zones: string[], around: number, priority: number): fc.Arbitrary<Layer> =>
  fc.record({
    id: fc.constant(`layer-${priority}`),
    priority: fc.constant(priority),
    timezone: fc.constantFrom(...zones),
    anchorDate: fc.integer({ min: -30, max: 10 }).map((days) => iso(around + days * DAY).slice(0, 10)),
    handoffTime: fc.integer({ min: 0, max: 95 }).map((n) => clock(n * 15)),
    length: fc.constantFrom<[number, Layer["shiftUnit"]]>(
      [1, "hours"], [5, "hours"], [8, "hours"], [12, "hours"], [36, "hours"], [1, "days"], [2, "days"], [7, "days"], [14, "days"],
    ),
    members: fc.array(user, { maxLength: 4 }),
    restrictions: fc.array(restriction, { maxLength: 2 }),
    effective: fc.oneof(
      { weight: 2, arbitrary: fc.constant([-60 * DAY, null] as const) },
      { weight: 1, arbitrary: fc.tuple(minutes(-3 * 1440, 0), minutes(1, 3 * 1440)) },
    ),
  }).map(({ length, effective, ...rest }) => ({
    ...rest,
    shiftLength: length[0],
    shiftUnit: length[1],
    effectiveFrom: iso(around + effective[0]),
    effectiveUntil: effective[1] === null ? null : iso(around + effective[1]),
  }));

const override = (around: number): fc.Arbitrary<Omit<Override, "id">> =>
  fc.record({
    userId: user,
    start: minutes(-4 * 1440, 6 * 1440),
    length: minutes(1, 3 * 1440),
    age: fc.integer({ min: 0, max: 2 }),
  }).map(({ userId, start, length, age }) => ({
    userId,
    start: iso(around + start),
    end: iso(around + start + length),
    createdAt: iso(around - age * 60 * MINUTE),
  }));

export interface RandomSchedule {
  layers: Layer[];
  overrides: Override[];
  range: Interval;
}

export const randomSchedule = (zones: string[]): fc.Arbitrary<RandomSchedule> =>
  fc.tuple(fc.constantFrom(...moments), fc.integer({ min: 0, max: 4 })).chain(([around, depth]) =>
    fc.record({
      layers: fc.tuple(...Array.from({ length: depth }, (_, i) => layer(zones, around, i + 1))),
      overrides: fc.array(override(around), { maxLength: 3 }).map((list) => list.map((o, i) => ({ id: `override-${i}`, ...o }))),
      range: fc
        .tuple(minutes(0, 5 * 1440), minutes(1, 9 * 1440))
        .map(([before, after]) => ({ start: around - before, end: around + after })),
    }),
  );
