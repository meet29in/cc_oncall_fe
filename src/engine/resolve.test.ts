import * as fc from "fast-check";
import { describe, expect, it } from "vitest";

import { gaps, handoffs, layerTimeline, onCallAt, resolve } from "./resolve";
import { oracle } from "./testing/oracle";
import { randomSchedule, settledZones, unsettledZones } from "./testing/random-schedule";
import type { Layer, Segment } from "./types";

const MINUTE = 60_000;
const anySchedule = randomSchedule([...settledZones, ...unsettledZones]);
const at = (iso: string) => Date.parse(iso);

describe("resolve", () => {
  it("covers any range exactly, with no holes and no overlaps", () => {
    fc.assert(
      fc.property(anySchedule, ({ layers, overrides, range }) => {
        let cursor = range.start;
        for (const segment of resolve(layers, overrides, range)) {
          expect(segment.start).toBe(cursor);
          expect(segment.end).toBeGreaterThan(segment.start);
          cursor = segment.end;
        }
        expect(cursor).toBe(range.end);
      }),
      { numRuns: 1000 },
    );
  });

  it("agrees with an independent reading of the rules", () => {
    fc.assert(
      fc.property(anySchedule, fc.array(fc.nat(), { minLength: 12, maxLength: 12 }), ({ layers, overrides, range }, picks) => {
        const timeline = resolve(layers, overrides, range);
        const minutes = Math.ceil((range.end - range.start) / MINUTE);
        // Random minutes, and the minutes either side of random boundaries.
        const moments = picks.flatMap((n) => {
          const { start, end } = timeline[n % timeline.length];
          return [range.start + (n % minutes) * MINUTE, start, Math.max(start, end - MINUTE)];
        });
        for (const t of moments) {
          const segment = timeline.find((s) => s.start <= t && t < s.end);
          expect(segment?.userId, new Date(t).toISOString()).toBe(oracle(layers, overrides, t));
          expect(onCallAt(layers, overrides, t).userId).toBe(segment?.userId);
        }
      }),
      { numRuns: 500 },
    );
  });

  it("gives the same answer whatever range is asked for", () => {
    fc.assert(
      fc.property(anySchedule, fc.nat(), ({ layers, overrides, range }, n) => {
        const middle = range.start + 1 + (n % (range.end - range.start));
        const split = [
          ...resolve(layers, overrides, { start: range.start, end: middle }),
          ...resolve(layers, overrides, { start: middle, end: range.end }),
        ];
        expect(handoffs(split)).toEqual(handoffs(resolve(layers, overrides, range)));
      }),
      { numRuns: 500 },
    );
  });

  it("does not depend on the order its input is in, or change it", () => {
    fc.assert(
      fc.property(anySchedule, ({ layers, overrides, range }) => {
        const before = structuredClone({ layers, overrides, range });
        const forwards = resolve(layers, overrides, range);
        expect(resolve(layers.toReversed(), overrides.toReversed(), range)).toEqual(forwards);
        expect({ layers, overrides, range }).toEqual(before);
      }),
      { numRuns: 200 },
    );
  });

  it("returns nothing for an empty range", () => {
    expect(resolve([], [], { start: 5, end: 5 })).toEqual([]);
  });
});

const rotation: Layer = {
  id: "l", priority: 1, timezone: "UTC", anchorDate: "2026-06-01", handoffTime: "09:00", shiftLength: 1, shiftUnit: "days",
  members: ["alice", "bob"], restrictions: [], effectiveFrom: "2026-06-01T09:00:00Z", effectiveUntil: null,
};

describe("layerTimeline", () => {
  it("shows an edited layer as one row, without splitting the shift it was edited in", () => {
    const edited = "2026-06-02T15:00:00Z";
    const versions = [
      { ...rotation, effectiveUntil: edited },
      { ...rotation, effectiveFrom: edited, members: ["alice", "bob", "carol"] },
    ];
    const row = layerTimeline(versions, { start: at("2026-06-01T09:00:00Z"), end: at("2026-06-04T09:00:00Z") });
    expect(row.map((s) => s.userId)).toEqual(["alice", "bob", "carol"]);
  });
});

describe("handoffs and gaps", () => {
  const segment = (start: number, end: number, userId: string | null, id = "a"): Segment => ({
    start, end, userId, source: userId === null ? null : { kind: "layer", id, shift: 0 },
  });
  const timeline = [segment(0, 1, "alice"), segment(1, 2, "alice", "b"), segment(2, 3, null), segment(3, 4, "bob")];

  it("joins one person's shifts when they are back to back", () => {
    expect(handoffs(timeline).map(({ start, end, userId }) => [start, end, userId])).toEqual([
      [0, 2, "alice"],
      [2, 3, null],
      [3, 4, "bob"],
    ]);
  });

  it("finds the time nobody covers", () => {
    expect(gaps(timeline)).toEqual([{ start: 2, end: 3 }]);
  });
});
