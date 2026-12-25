import { describe, expect, it } from "vitest";

import type { Segment } from "@/engine/types";

import { daysIn, hoursIn, place, snap, splitByOutcome } from "./geometry";
import { dateKey, move, rangeOf, titleOf } from "./view";

const at = (text: string) => Date.parse(text);
const iso = (t: number) => new Date(t).toISOString().slice(0, 16);
const NY = "America/New_York";

describe("placing bars", () => {
  const range = { start: 100, end: 200 };
  it("clips to the range", () => {
    expect(place({ start: 50, end: 150 }, range)).toEqual({ left: 0, width: 50 });
    expect(place({ start: 120, end: 130 }, range)).toEqual({ left: 20, width: 10 });
  });
  it("leaves out what only touches it", () => {
    expect(place({ start: 0, end: 100 }, range)).toBeNull();
    expect(place({ start: 200, end: 300 }, range)).toBeNull();
  });
});

describe("the grid", () => {
  it("has short and long days when clocks change", () => {
    const hours = (from: string) => daysIn(rangeOf("week", from, NY), NY).map((d) => (d.end - d.start) / 3_600_000);
    expect(hours("2026-03-06")).toEqual([24, 24, 23, 24, 24, 24, 24]);
    expect(hours("2026-10-30")).toEqual([24, 24, 25, 24, 24, 24, 24]);
    expect(hoursIn(rangeOf("day", "2026-03-08", NY))).toHaveLength(23);
  });

  it("snaps to clock times, whatever the zone's offset", () => {
    expect(iso(snap(at("2026-12-25T10:22:00Z"), "UTC", 15))).toBe("2026-12-25T10:15");
    expect(iso(snap(at("2026-12-25T10:23:00Z"), "UTC", 15))).toBe("2026-12-25T10:30");
    // 15:50 in Kolkata, which is 10:20 UTC. The nearest hour there is 16:00.
    expect(iso(snap(at("2026-12-25T10:20:00Z"), "Asia/Kolkata", 60))).toBe("2026-12-25T10:30");
    expect(iso(snap(at("2026-12-25T23:50:00Z"), "UTC", 60))).toBe("2026-12-26T00:00");
  });

  it("snaps to the clock on a day that is an hour short", () => {
    expect(iso(snap(at("2026-03-08T17:10:00Z"), NY, 360))).toBe("2026-03-08T16:00"); // 13:10 becomes 12:00.
  });
});

describe("views", () => {
  it("follow the calendar of the zone they are read in", () => {
    expect(rangeOf("day", "2026-12-25", NY)).toEqual({ start: at("2026-12-25T05:00Z"), end: at("2026-12-26T05:00Z") });
    expect(rangeOf("month", "2026-12-25", "UTC")).toEqual({ start: at("2026-12-01T00:00Z"), end: at("2027-01-01T00:00Z") });
    expect(dateKey(at("2026-12-25T03:00:00Z"), NY)).toBe("2026-12-24");
  });
  it("move by their own length", () => {
    expect(move("day", "2026-12-31", 1)).toBe("2027-01-01");
    expect(move("week", "2026-12-25", -1)).toBe("2026-12-18");
    expect(move("month", "2027-01-31", 1)).toBe("2027-02-28");
  });
  it("have short titles", () => {
    const title = (view: "day" | "week" | "month", date: string) => titleOf(view, rangeOf(view, date, NY), NY);
    expect(title("day", "2026-12-25")).toBe("Friday 25 December 2026");
    expect(title("week", "2026-12-18")).toBe("18 – 24 December 2026");
    expect(title("week", "2026-11-27")).toBe("27 Nov – 3 Dec 2026");
    expect(title("week", "2026-12-28")).toBe("28 Dec 2026 – 3 Jan 2027");
    expect(title("month", "2026-12-25")).toBe("December 2026");
  });
});

describe("what became of a layer's shifts", () => {
  const segment = (start: number, end: number, id: string, kind: "layer" | "override" = "layer"): Segment => ({
    start, end, userId: "u", source: { kind, id, shift: 0 },
  });
  it("tells the parts that count from the parts covered by something above", () => {
    const row = [segment(0, 10, "low")];
    const final = [segment(0, 3, "low"), segment(3, 6, "high"), segment(6, 8, "o", "override"), segment(8, 10, "low")];
    expect(splitByOutcome(row, final).map(({ start, end, wins }) => [start, end, wins])).toEqual([[0, 3, true], [3, 8, false], [8, 10, true]]);
  });
  it("keeps separate shifts separate", () => {
    const row = [segment(0, 5, "low"), segment(5, 10, "low")];
    expect(splitByOutcome(row, row).map(({ start, end, wins }) => [start, end, wins])).toEqual([[0, 5, true], [5, 10, true]]);
  });
});
