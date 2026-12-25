import { IANAZone } from "luxon";
import { describe, expect, it } from "vitest";

import { DAY, HOUR, instantOf, isoWeekday, wallTime, wallTimeAt } from "./wall-time";

const iso = (date: string, time: string, zone: string) =>
  new Date(instantOf(wallTime(date, time), IANAZone.create(zone))).toISOString();

describe("instantOf", () => {
  it.each([
    ["an ordinary morning", "2026-07-01", "09:00", "America/New_York", "2026-07-01T13:00:00.000Z"],
    ["a time clocks skip happens at the jump", "2026-03-08", "02:30", "America/New_York", "2026-03-08T07:00:00.000Z"],
    ["the time clocks jump to", "2026-03-08", "03:00", "America/New_York", "2026-03-08T07:00:00.000Z"],
    ["a time that occurs twice happens the first time", "2026-11-01", "01:30", "America/New_York", "2026-11-01T05:30:00.000Z"],
    ["the end of the repeated hour", "2026-11-01", "02:00", "America/New_York", "2026-11-01T07:00:00.000Z"],
    ["a half-hour change", "2026-04-05", "01:45", "Australia/Lord_Howe", "2026-04-04T14:45:00.000Z"],
    ["a day that never happened", "2011-12-30", "09:00", "Pacific/Apia", "2011-12-30T10:00:00.000Z"],
  ])("%s", (_, date, time, zone, expected) => {
    expect(iso(date, time, zone)).toBe(expected);
  });

  // Consecutive shifts can only meet exactly if a later reading never maps to an earlier moment.
  it.each(["America/New_York", "America/St_Johns", "Australia/Lord_Howe", "Africa/Casablanca", "Asia/Kathmandu", "Pacific/Apia"])(
    "never runs backwards in %s",
    (name) => {
      const zone = IANAZone.create(name);
      const start = wallTime(name === "Pacific/Apia" ? "2011-01-01" : "2026-01-01", "00:00");
      let previous = -Infinity;
      for (let wall = start; wall < start + 366 * DAY; wall += HOUR / 4) {
        const instant = instantOf(wall, zone);
        if (instant < previous) expect.fail(`${new Date(wall).toISOString()} maps to an earlier moment`);
        if (wallTimeAt(instant, zone) < wall) expect.fail(`${new Date(wall).toISOString()} has not been reached`);
        previous = instant;
      }
    },
  );
});

it("counts weekdays from Monday", () => {
  expect(isoWeekday(wallTime("2026-06-01", "00:00"))).toBe(1);
  expect(isoWeekday(wallTime("2026-06-07", "23:59"))).toBe(7);
  expect(isoWeekday(wallTime("1969-12-31", "12:00"))).toBe(3);
});

it("refuses text that is not a date and time", () => {
  expect(() => wallTime("2026-13-01", "09:00")).toThrow(RangeError);
  expect(() => wallTime("2026-01-01", "")).toThrow(RangeError);
});
