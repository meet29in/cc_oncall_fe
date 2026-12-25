import { describe, expect, it } from "vitest";

import { compareCount, comparePace, durationTicks, fairness, rangesOf, weeksIn } from "./analytics";
import type { EngineerLoad } from "./types";

const LA = "America/Los_Angeles";
const christmas = Date.parse("2026-12-25T09:30:00Z"); // Friday 01:30 in Los Angeles

describe("the period to look at", () => {
  it("starts on a Monday in the reader's timezone, and compares the same weekdays", () => {
    expect(rangesOf("4w", christmas, LA)).toEqual({
      range: { from: "2026-11-30T08:00:00.000Z", to: "2026-12-25T09:30:00.000Z" },
      before: { from: "2026-11-02T08:00:00.000Z", to: "2026-11-27T09:30:00.000Z" },
    });
  });

  it("keeps to local midnight when the clocks change in between", () => {
    const { range } = rangesOf("12w", christmas, LA);
    expect(range.from).toBe("2026-10-05T07:00:00.000Z");
  });

  it("compares this month with the same part of last month", () => {
    expect(rangesOf("this-month", christmas, "UTC")).toEqual({
      range: { from: "2026-12-01T00:00:00.000Z", to: "2026-12-25T09:30:00.000Z" },
      before: { from: "2026-11-01T00:00:00.000Z", to: "2026-11-25T09:30:00.000Z" },
    });
  });

  it("covers the whole of last month", () => {
    expect(rangesOf("last-month", christmas, "UTC")).toEqual({
      range: { from: "2026-11-01T00:00:00.000Z", to: "2026-12-01T00:00:00.000Z" },
      before: { from: "2026-10-01T00:00:00.000Z", to: "2026-11-01T00:00:00.000Z" },
    });
  });

  it("does not run past the end of a shorter month", () => {
    const { before } = rangesOf("this-month", Date.parse("2027-03-31T12:00:00Z"), "UTC");
    expect(before).toEqual({ from: "2027-02-01T00:00:00.000Z", to: "2027-02-28T12:00:00.000Z" });
  });
});

describe("weeks in the charts", () => {
  it("lists each one, named after its Monday, whether or not anything happened", () => {
    expect(weeksIn(rangesOf("4w", christmas, LA).range, LA)).toEqual(["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21"]);
  });

  it("includes a week the range only touches", () => {
    expect(weeksIn(rangesOf("last-month", christmas, "UTC").range, "UTC")).toEqual(["2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"]);
  });
});

describe("comparing with the period before", () => {
  it.each([
    [240, 420, "3 min quicker than"],
    [4200, 3600, "10 min slower than"],
    [410, 400, "About the same as"],
    [0, 0, "About the same as"],
    [null, 400, null],
    [400, null, null],
  ])("puts %s s against %s s as %s", (now, before, text) => expect(comparePace(now, before)).toBe(text));

  it("counts", () => {
    expect([compareCount(12, 8), compareCount(3, 8), compareCount(5, 5)]).toEqual(["4 more than", "5 fewer than", "The same as"]);
  });
});

describe("fairness", () => {
  const load = (userId: string, offHours: number, weekendHours: number, businessHours: number, pages = 0): EngineerLoad => ({
    userId, offHours, weekendHours, businessHours, totalHours: offHours + weekendHours + businessHours, shifts: 1, pages, nightPages: 0,
  });

  it("compares the most loaded person with the average", () => {
    const result = fairness([load("ana", 60, 30, 10), load("ben", 20, 0, 30), load("cleo", 0, 0, 0, 5)]);
    expect(result).toMatchObject({ people: 2, most: { userId: "ana" }, average: { totalHours: 75, offHours: 40, pages: 0 } });
    expect(result?.ratio).toBeCloseTo(100 / 75);
    expect(result?.unsocial).toBeCloseTo(110 / 150);
  });

  it("has nothing to say when nobody was on call", () => {
    expect(fairness([load("cleo", 0, 0, 0, 5)])).toBeNull();
    expect(fairness([])).toBeNull();
  });
});

describe("axis for times", () => {
  it.each([
    [0, [0, 60]],
    [230, [0, 60, 120, 180, 240]],
    [574, [0, 300, 600]],
    [6488, [0, 1800, 3600, 5400, 7200]],
    [5 * 86_400, [0, 172_800, 345_600, 518_400]],
  ])("reaches %s s in a few round steps", (most, ticks) => expect(durationTicks(most)).toEqual(ticks));

  it("always reaches the largest value without crowding the axis", () => {
    for (let most = 1; most < 3_000_000; most = Math.ceil(most * 1.3)) {
      const ticks = durationTicks(most);
      expect(ticks.at(-1)).toBeGreaterThanOrEqual(most);
      expect(ticks.length).toBeLessThanOrEqual(5);
    }
  });
});
