import { describe, expect, it } from "vitest";

import { everyone, isIn, matches, mine, needsCover, sameFilter, weekFrom } from "./board";
import type { BoardEntry, Conflict, Swap } from "./types";

const entry = (over: Partial<BoardEntry> = {}): BoardEntry => ({
  scheduleId: "s1", memberIds: ["ana", "ben"], current: null, next: null, timeline: [], gaps: [], conflicts: [], ...over,
});
const duty = (userId: string) => ({ userId, since: null, until: null, source: { kind: "layer" as const, id: "l", shift: 0 } });
const subject = (over: Partial<BoardEntry> = {}) => ({ entry: entry(over), teamId: "payments", text: "Payments primary Ana Díaz" });

describe("the week on the board", () => {
  it("is seven calendar days in the timezone it is read in", () => {
    const now = Date.parse("2026-12-25T03:00:00Z");
    expect(weekFrom(now, "America/Los_Angeles")).toEqual({ from: "2026-12-24T08:00:00.000Z", to: "2026-12-31T08:00:00.000Z" });
    expect(weekFrom(now, "Asia/Tokyo")).toEqual({ from: "2026-12-24T15:00:00.000Z", to: "2026-12-31T15:00:00.000Z" });
  });

  it("is an hour short when clocks go forward", () => {
    const { from, to } = weekFrom(Date.parse("2026-03-06T12:00:00Z"), "America/New_York");
    expect(Date.parse(to) - Date.parse(from)).toBe((7 * 24 - 1) * 3_600_000);
  });
});

describe("schedules someone is in", () => {
  it("covers their rotations and anything they are covering", () => {
    expect(isIn(entry(), "ana")).toBe(true);
    expect(isIn(entry(), "cleo")).toBe(false);
    expect(isIn(entry({ current: duty("cleo") }), "cleo")).toBe(true);
    expect(isIn(entry({ next: duty("cleo") }), "cleo")).toBe(true);
    expect(isIn(entry({ timeline: [{ start: "", end: "", userId: "cleo", source: null }] }), "cleo")).toBe(true);
  });
});

describe("filters", () => {
  const gaps = [{ start: "2026-12-27T00:00:00Z", end: "2026-12-28T00:00:00Z" }];

  it("shows everything when empty", () => expect(matches(subject(), everyone, "cleo")).toBe(true));

  it.each([
    ["mine, in it", mine, {}, "ana", true],
    ["mine, not in it", mine, {}, "cleo", false],
    ["its team", { ...everyone, teamIds: ["payments", "mobile"] }, {}, "ana", true],
    ["another team", { ...everyone, teamIds: ["mobile"] }, {}, "ana", false],
    ["on call now", { ...everyone, status: "on_call_now" as const }, { current: duty("ana") }, "ana", true],
    ["on call now, but it is someone else", { ...everyone, status: "on_call_now" as const }, { current: duty("ben") }, "ana", false],
    ["with gaps", { ...everyone, status: "has_gaps" as const }, { gaps }, "ana", true],
    ["without gaps", { ...everyone, status: "has_gaps" as const }, {}, "ana", false],
    ["words in any order and case", { ...everyone, query: " ANA pay " }, {}, "ana", true],
    ["a word that is not there", { ...everyone, query: "payments cleo" }, {}, "ana", false],
    ["conditions that hold together", { ...mine, teamIds: ["payments"], query: "primary" }, {}, "ben", true],
    ["conditions that do not", { ...mine, teamIds: ["mobile"], query: "primary" }, {}, "ben", false],
  ])("%s", (_, filter, over, userId, expected) => expect(matches(subject(over), filter, userId)).toBe(expected));

  it("are the same whatever order the teams were chosen in", () => {
    expect(sameFilter({ ...mine, teamIds: ["a", "b"] }, { ...mine, teamIds: ["b", "a"] })).toBe(true);
    expect(sameFilter(mine, everyone)).toBe(false);
    expect(sameFilter({ ...mine, query: "Ana " }, { ...mine, query: "ana" })).toBe(true);
  });
});

describe("shifts during time off", () => {
  const conflict = { scheduleId: "s1", userId: "ana", start: "2027-01-06T14:00:00Z", end: "2027-01-10T14:00:00Z" } as Conflict;
  const swap = (over: Partial<Swap>) =>
    ({ scheduleId: "s1", requesterId: "ana", status: "pending", give: { start: "2027-01-06T14:00:00Z", end: "2027-01-08T14:00:00Z" }, ...over }) as Swap;
  const spans = (swaps: Swap[], who = "ana") =>
    needsCover([conflict], swaps, who).map(({ start, end }) => [new Date(start).toISOString().slice(0, 13), new Date(end).toISOString().slice(0, 13)]);

  it("needs cover in full if nobody has been asked", () => expect(spans([])).toEqual([["2027-01-06T14", "2027-01-10T14"]]));
  it("leaves out what a teammate has been asked to take", () => expect(spans([swap({})])).toEqual([["2027-01-08T14", "2027-01-10T14"]]));
  it("needs nothing once everything has been asked for", () =>
    expect(spans([swap({}), swap({ give: { start: "2027-01-07T00:00:00Z", end: "2027-01-11T00:00:00Z" } })])).toEqual([]));
  it.each([
    ["declined", { status: "declined" as const }],
    ["for another schedule", { scheduleId: "s2" }],
    ["from someone else", { requesterId: "ben" }],
  ])("ignores a request that was %s", (_, over) => expect(spans([swap(over)])).toEqual([["2027-01-06T14", "2027-01-10T14"]]));
  it("is only about the person asking", () => expect(spans([], "ben")).toEqual([]));
});
