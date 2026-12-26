import { describe, expect, it } from "vitest";

import { gaps, onCallAt, resolve } from "@/engine/resolve";
import type { Schedule, Shift, Timeline } from "@/lib/types";

import { agreesWithServer, draftOf, missing, newLayer, toEngine, toRequest, windowPresets, type DraftLayer } from "./draft";

const now = Date.parse("2026-12-25T08:00:00Z"); // A Friday.
const NY = "America/New_York";

describe("a new layer", () => {
  it("puts the first person on call this week", () => {
    const layer = newLayer(NY, now, { members: ["ana", "ben"] });
    expect(layer.anchorDate).toBe("2026-12-21");
    const engine = toEngine([layer], now);
    expect(onCallAt(engine, [], now).userId).toBe("ana");
    expect(onCallAt(engine, [], Date.parse("2026-12-28T14:00:00Z")).userId).toBe("ben");
  });

  it("does not reach back before it was saved", () => {
    const engine = toEngine([newLayer(NY, now, { members: ["ana"] })], now);
    expect(onCallAt(engine, [], now - 1).userId).toBeNull();
  });
});

describe("the preset hours", () => {
  it.each([NY, "Europe/London", "Asia/Kolkata", "Australia/Lord_Howe"])("cover every moment of a year exactly once between them, in %s", (zone) => {
    const year = { start: Date.parse("2026-01-01T00:00:00Z"), end: Date.parse("2027-01-01T00:00:00Z") };
    const [business, nights] = (["business", "nights"] as const).map((preset) =>
      newLayer(zone, year.start, { members: [preset], restrictions: windowPresets[preset].windows, effectiveFrom: "2025-12-01T00:00:00Z" }),
    );
    expect(gaps(resolve(toEngine([business, nights], year.start), [], year))).toEqual([]);
    // Whichever is on top wins where they overlap, so the order only matters if they do.
    const holders = (layers: DraftLayer[]) => resolve(toEngine(layers, year.start), [], year).map((s) => [s.start, s.userId]);
    expect(holders([business, nights])).toEqual(holders([nights, business]));
  });
});

describe("unfinished layers", () => {
  it.each([
    ["nobody in it", { members: [] }],
    ["no length", { shiftLength: 0 }],
    ["no first handoff", { anchorDate: "" }],
    ["no handoff time", { handoffTime: "" }],
    ["a window without days", { restrictions: [{ days: [], start: "09:00", end: "17:00" }] }],
    ["a window without hours", { restrictions: [{ days: [1], start: "", end: "17:00" }] }],
  ])("are left out of the preview: %s", (_, over) => {
    const layer = newLayer(NY, now, { members: ["ana"], ...over });
    expect(missing(layer)).not.toBeNull();
    expect(toEngine([layer], now)).toEqual([]);
  });

  it("do not change who wins among the rest", () => {
    const [low, broken, high] = [["ana"], [], ["ben"]].map((members) => newLayer(NY, now, { members }));
    expect(onCallAt(toEngine([low, broken, high], now), [], now).userId).toBe("ben");
  });
});

const schedule: Schedule = {
  id: "s", teamId: "t", name: "Primary", identifier: "primary", aliases: ["checkout"], description: "", timezone: NY, version: 4, createdAt: "", updatedAt: "",
  layers: [
    {
      id: "l", name: "Weekly", priority: 1, timezone: NY, anchorDate: "2026-09-21", handoffTime: "09:00", shiftLength: 7, shiftUnit: "days",
      members: ["ana", "ben"], restrictions: [], effectiveFrom: "2026-09-26T00:00:00Z", effectiveUntil: null,
    },
  ],
};

it("sends the API only what it accepts", () => {
  const draft = draftOf(schedule);
  const body = toRequest({ ...draft, layers: [...draft.layers, newLayer(NY, now, { members: ["ana"] })] }, 4);
  expect(body.version).toBe(4);
  expect(Object.keys(body).sort()).toEqual(["description", "identifier", "layers", "name", "teamId", "timezone", "version"]);
  expect(Object.keys(body.layers[0]).sort()).toEqual(
    ["anchorDate", "effectiveFrom", "effectiveUntil", "handoffTime", "id", "members", "name", "restrictions", "shiftLength", "shiftUnit", "timezone"],
  );
  expect(body.layers.map((l) => [l.id, l.effectiveFrom])).toEqual([["l", "2026-09-26T00:00:00Z"], ["", null]]);
});

describe("checking the browser against the server", () => {
  const from = Date.parse("2026-12-25T05:00:00Z");
  const to = from + 28 * 86_400_000;
  const timeline = (shiftBy = 0) => {
    const final = resolve(schedule.layers, [], { start: from, end: to }).map((s, i, all) => ({
      ...s,
      start: new Date(s.start + (i === 0 ? 0 : shiftBy)).toISOString(),
      end: new Date(s.end + (i === all.length - 1 ? 0 : shiftBy)).toISOString(),
    })) as Shift[];
    return { from: new Date(from).toISOString(), to: new Date(to).toISOString(), final, overrides: [] } as unknown as Timeline;
  };
  it("is content when both say the same", () => expect(agreesWithServer(schedule, timeline(), now)).toBe(true));
  it("notices handoffs an hour apart", () => expect(agreesWithServer(schedule, timeline(3_600_000), now)).toBe(false));
  it("ignores what is over, since past versions are not in the schedule", () => {
    const edited = timeline();
    edited.final = [{ ...edited.final[0], end: new Date(now).toISOString(), userId: "gone" }, { ...edited.final[0], start: new Date(now).toISOString() }, ...edited.final.slice(1)];
    expect(agreesWithServer(schedule, edited, now)).toBe(true);
  });
});
