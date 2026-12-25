import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import * as fc from "fast-check";
import { describe, expect, it } from "vitest";

import { onCallAt, resolve } from "./resolve";
import { randomSchedule, settledZones } from "./testing/random-schedule";
import type { Layer, Override, Segment } from "./types";

/**
 * These files are shared with cc_oncall_be, whose Go engine has to give the same answers
 * (internal/engine/testdata/conformance). After changing one, copy it across.
 *
 * handwritten.json was worked out by hand from the rules. generated.json is this engine's
 * own output for random schedules, so it is the Go tests that check it. To write it
 * again, run `npm test -- -u`.
 */
const directory = path.join(import.meta.dirname, "conformance");

interface Case {
  name: string;
  from: string;
  to: string;
  layers: Layer[];
  overrides: Override[];
  timeline: { start: string; end: string; user: string | null; source: string | null }[];
}

const iso = (t: number) => new Date(t).toISOString().replace(".000Z", "Z");

function describeTimeline(timeline: Segment[]): Case["timeline"] {
  return timeline.map(({ start, end, userId, source }) => ({
    start: iso(start),
    end: iso(end),
    user: userId,
    source: source && (source.kind === "override" ? `override:${source.id}` : `${source.id}#${source.shift}`),
  }));
}

describe.each(readdirSync(directory))("%s", (file) => {
  const { cases } = JSON.parse(readFileSync(path.join(directory, file), "utf8")) as { cases: Case[] };

  it.each(cases)("$name", ({ from, to, layers, overrides, timeline }) => {
    const resolved = resolve(layers, overrides, { start: Date.parse(from), end: Date.parse(to) });
    expect(describeTimeline(resolved)).toEqual(timeline);

    for (const { start, end, userId, source } of resolved) {
      for (const t of [start, Math.floor((start + end) / 2), end - 1]) {
        expect(onCallAt(layers, overrides, t)).toMatchObject({ userId, source });
      }
    }
  });
});

it("generated.json is up to date", async () => {
  const samples = await fc.sample(randomSchedule(settledZones), { seed: 20260101, numRuns: 100 });
  const cases = samples.map(({ layers, overrides, range }, i) => ({
    name: `random schedule ${i + 1}`,
    from: iso(range.start),
    to: iso(range.end),
    layers,
    overrides,
    timeline: describeTimeline(resolve(layers, overrides, range)),
  }));
  const file = `{"cases":[\n${cases.map((c) => JSON.stringify(c)).join(",\n")}\n]}\n`;
  await expect(file).toMatchFileSnapshot(path.join(directory, "generated.json"));
});
