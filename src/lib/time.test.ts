import { describe, expect, it } from "vitest";

import { DAY, HOUR, MINUTE, fromLocalInput, length, nearDayAndClock, relative, span, startOfDay, toLocalInput, zoneName } from "./time";

const now = Date.parse("2026-12-25T08:00:00Z");

describe("clock times", () => {
  it("follow the zone they are asked for in", () => {
    expect(nearDayAndClock("2026-12-26T01:30:00Z", "America/New_York", now)).toBe("20:30");
    expect(nearDayAndClock("2026-12-26T01:30:00Z", "Asia/Tokyo", now)).toBe("tomorrow, 10:30");
    expect(nearDayAndClock("2026-12-28T14:00:00Z", "America/New_York", now)).toBe("Mon 28 Dec, 09:00");
  });

  it("name the second day of a span only if it differs", () => {
    expect(span("2026-12-28T14:00:00Z", "2026-12-28T22:00:00Z", "America/New_York")).toBe("Mon 28 Dec, 09:00 – 17:00");
    expect(span("2026-12-28T14:00:00Z", "2026-12-29T14:00:00Z", "America/New_York")).toBe("Mon 28 Dec, 09:00 – Tue 29 Dec, 09:00");
  });

  it("survive a round trip through an input", () => {
    expect(toLocalInput("2026-12-28T14:00:00Z", "America/New_York")).toBe("2026-12-28T09:00");
    expect(fromLocalInput("2026-12-28T09:00", "America/New_York")).toBe(Date.parse("2026-12-28T14:00:00Z"));
    expect(fromLocalInput("", "UTC")).toBeNull();
  });
});

describe("startOfDay", () => {
  it("counts calendar days, not 24-hour steps", () => {
    const beforeChange = Date.parse("2026-03-08T05:00:00Z"); // midnight in New York, the day clocks go forward
    expect(startOfDay(beforeChange, "America/New_York", 1) - beforeChange).toBe(23 * HOUR);
  });
});

describe("lengths", () => {
  it.each([
    [30_000, "30 s"],
    [45 * MINUTE, "45 min"],
    [2 * HOUR + 5 * MINUTE, "2 h 5 min"],
    [DAY, "1 d"],
    [3 * DAY + 4 * HOUR + 12 * MINUTE, "3 d 4 h"],
    [59.6 * MINUTE, "1 h"],
  ])("%d ms is %s", (ms, text) => {
    expect(length(ms)).toBe(text);
  });

  it("read as before or after now", () => {
    expect(relative(now + 45 * MINUTE, now)).toBe("in 45 min");
    expect(relative(now - 2 * HOUR, now)).toBe("2 h ago");
    expect(relative(now + 1000, now)).toBe("now");
  });
});

describe("zoneName", () => {
  it.each([
    ["America/New_York", "New York, UTC−5"],
    ["Asia/Kolkata", "Kolkata, UTC+5:30"],
    ["Europe/London", "London, UTC"],
    ["UTC", "UTC"],
  ])("%s", (zone, name) => {
    expect(zoneName(zone, now)).toBe(name);
  });
});
