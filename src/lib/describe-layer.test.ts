import { expect, it } from "vitest";

import { describeCadence, describeDays, describeRestriction, describeRotation } from "./describe-layer";

it.each([
  [1, "days", "Daily"],
  [7, "days", "Weekly"],
  [14, "days", "Every 2 weeks"],
  [10, "days", "Every 10 days"],
  [12, "hours", "Every 12 hours"],
  [1, "hours", "Hourly"],
] as const)("%i %s is %s", (shiftLength, shiftUnit, text) => expect(describeCadence({ shiftLength, shiftUnit })).toBe(text));

it("names the handoff day only if it is always the same", () => {
  const monday = { anchorDate: "2026-09-21", handoffTime: "09:00" };
  expect(describeRotation({ ...monday, shiftLength: 14, shiftUnit: "days" })).toBe("Every 2 weeks, Mondays at 09:00");
  expect(describeRotation({ ...monday, shiftLength: 3, shiftUnit: "days" })).toBe("Every 3 days at 09:00");
  expect(describeRotation({ ...monday, shiftLength: 8, shiftUnit: "hours" })).toBe("Every 8 hours from 09:00");
});

it.each([
  [[1, 2, 3, 4, 5], "Mon–Fri"],
  [[6, 7], "Sat, Sun"],
  [[7, 1, 2, 3], "Mon–Wed, Sun"],
  [[1, 3, 5], "Mon, Wed, Fri"],
  [[1, 2, 3, 4, 5, 6, 7], "every day"],
])("%j is %s", (days, text) => expect(describeDays(days)).toBe(text));

it("describes a window", () => {
  expect(describeRestriction({ days: [1, 2, 3, 4, 5], start: "17:00", end: "09:00" })).toBe("Mon–Fri, 17:00–09:00");
  expect(describeRestriction({ days: [6, 7], start: "00:00", end: "00:00" })).toBe("Sat, Sun");
  expect(describeRestriction({ days: [1, 2, 3, 4, 5, 6, 7], start: "09:00", end: "17:00" })).toBe("09:00–17:00 every day");
});
