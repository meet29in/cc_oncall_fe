import { DateTime } from "luxon";

import { handoffs, resolve } from "@/engine/resolve";
import type { Interval, Layer, Override, Restriction } from "@/engine/types";
import { toSegments } from "@/components/timeline/geometry";
import { inZone, iso } from "@/lib/time";
import type { NamedLayer, Schedule, Timeline } from "@/lib/types";
import { newKey } from "@/lib/utils";

/* A schedule while it is being edited. */

export interface DraftLayer extends Omit<NamedLayer, "priority"> {
  /** Tells layers apart on the page. A new one has no id until it is saved. */
  key: string;
  /** Empty to start as soon as it is saved. */
  effectiveFrom: string;
}

export interface Draft {
  name: string;
  identifier: string;
  description: string;
  teamId: string;
  timezone: string;
  /** From the bottom of the stack to the top, as in the API. */
  layers: DraftLayer[];
}

export const draftOf = ({ name, identifier, description, teamId, timezone, layers }: Schedule): Draft => ({
  name, identifier, description, teamId, timezone, layers: layers.map((layer) => ({ ...layer, key: layer.id })),
});

/** Around the clock, weekly, handing over on Monday mornings. The first person is on call this week. */
export function newLayer(timezone: string, now: number, over: Partial<DraftLayer> = {}): DraftLayer {
  return {
    key: newKey(),
    id: "",
    name: "Weekly rotation",
    timezone,
    anchorDate: inZone(now, timezone).startOf("week").toFormat("yyyy-MM-dd"),
    handoffTime: "09:00",
    shiftLength: 7,
    shiftUnit: "days",
    members: [],
    restrictions: [],
    effectiveFrom: "",
    effectiveUntil: null,
    ...over,
  };
}

const workdays = [1, 2, 3, 4, 5];
const weekend = [6, 7];
/** Between them these cover the whole week exactly once. The weekend lasts until work starts on Monday. */
export const windowPresets: Record<"business" | "nights", { name: string; windows: Restriction[] }> = {
  business: { name: "Business hours", windows: [{ days: workdays, start: "09:00", end: "17:00" }] },
  nights: {
    name: "Nights and weekends",
    windows: [{ days: workdays, start: "17:00", end: "09:00" }, { days: weekend, start: "09:00", end: "09:00" }],
  },
};

/** Why a layer cannot be worked out yet, or null if it can. The server has the full set of rules. */
export function missing(layer: DraftLayer): string | null {
  if (layer.members.length === 0) return "it has nobody in it";
  if (!(Number.isInteger(layer.shiftLength) && layer.shiftLength >= 1)) return "its shifts have no length";
  if (!DateTime.fromISO(`${layer.anchorDate}T${layer.handoffTime}`).isValid) return "it has no first handoff";
  if (layer.restrictions.some((r) => r.days.length === 0 || !r.start || !r.end)) return "one of its time windows is not finished";
  return null;
}

/** The layers that can be worked out, in the engine's terms, as they would be if saved at `now`. */
export function toEngine(layers: DraftLayer[], now: number): Layer[] {
  return layers
    .map((layer, i) => ({ ...layer, id: layer.key, priority: i + 1, effectiveFrom: layer.effectiveFrom || iso(now) }))
    .filter((layer) => missing(layer) === null);
}

/** What the API takes. It decides priorities from the order. */
export function toRequest(draft: Draft, version: number) {
  return {
    ...draft,
    version,
    layers: draft.layers.map(
      ({ id, name, timezone, anchorDate, handoffTime, shiftLength, shiftUnit, members, restrictions, effectiveFrom, effectiveUntil }) => ({
        id, name, timezone, anchorDate, handoffTime, shiftLength, shiftUnit, members, restrictions, effectiveFrom: effectiveFrom || null, effectiveUntil,
      }),
    ),
  };
}

/**
 * Whether this browser works out the saved schedule as the server does. They run the same
 * rules, but countries change their clocks at short notice and a browser may not have heard.
 */
export function agreesWithServer(schedule: Schedule, timeline: Timeline, now: number): boolean {
  const range: Interval = { start: Math.max(now, Date.parse(timeline.from)), end: Date.parse(timeline.to) };
  const key = (segments: ReturnType<typeof resolve>) =>
    JSON.stringify(
      handoffs(segments)
        .map(({ start, end, userId }) => [Math.max(start, range.start), Math.min(end, range.end), userId] as const)
        .filter(([start, end]) => start < end),
    );
  return key(resolve(schedule.layers, timeline.overrides as Override[], range)) === key(toSegments(timeline.final));
}
