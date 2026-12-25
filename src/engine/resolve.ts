/**
 * Works out who is on call. Rotation layers and one-off overrides go in, and a flat
 * timeline comes out that covers the range exactly: segments never overlap, and time
 * nobody covers is a segment of its own with no user.
 *
 * These functions are pure. They read no clock and make no requests, so the same input
 * always gives the same answer.
 *
 * The backend resolves schedules in Go by the same rules, and its answer is the one that
 * pages people. This version previews edits before they are saved. The cases in
 * ./conformance hold both to the same answers.
 */
import { claim, isEmpty } from "./intervals";
import { layerSegments } from "./rotation";
import type { Instant, Interval, Layer, Override, Segment } from "./types";

/**
 * The final timeline for a range.
 *
 * Overrides beat layers, and of two overrides the newer wins. Among layers the highest
 * priority that covers a moment wins, and moments it leaves open fall through to the
 * next one down.
 */
export function resolve(layers: Layer[], overrides: Override[], range: Interval): Segment[] {
  if (isEmpty(range)) return [];
  let free = [{ start: range.start, end: range.end }];
  const timeline: Segment[] = [];
  const assign = (segments: Segment[]) => {
    const { taken, rest } = claim(free, segments);
    timeline.push(...taken);
    free = rest;
  };

  for (const override of overrides.toSorted(newestFirst)) assign([overrideSegment(override)]);
  for (const layer of layers.toSorted(highestFirst)) assign(layerSegments(layer, range));
  for (const uncovered of free) timeline.push({ ...uncovered, userId: null, source: null });
  return joinShifts(timeline);
}

/**
 * Who is on call at one moment. This is `resolve` over a single millisecond, so it can
 * never disagree with the timeline.
 */
export function onCallAt(layers: Layer[], overrides: Override[], t: Instant): Segment {
  return resolve(layers, overrides, { start: t, end: t + 1 })[0];
}

/** What one layer contributes on its own, across all the versions it has had. */
export function layerTimeline(versions: Layer[], range: Interval): Segment[] {
  return joinShifts(versions.flatMap((version) => layerSegments(version, range)));
}

/**
 * Joins neighbours with the same person on call, so that every boundary left is a moment
 * when the responder really changes.
 */
export function handoffs(timeline: Segment[]): Segment[] {
  return join(timeline, (a, b) => a.userId === b.userId);
}

/** The stretches of a timeline with nobody on call. */
export function gaps(timeline: Segment[]): Interval[] {
  return handoffs(timeline)
    .filter((segment) => segment.userId === null)
    .map(({ start, end }) => ({ start, end }));
}

function overrideSegment(override: Override): Segment {
  return {
    start: Date.parse(override.start),
    end: Date.parse(override.end),
    userId: override.userId,
    source: { kind: "override", id: override.id, shift: 0 },
  };
}

/** Sorts segments and mends any shift that an edit to its layer cut in two. */
function joinShifts(segments: Segment[]): Segment[] {
  return join(
    segments.sort((a, b) => a.start - b.start),
    (a, b) =>
      a.userId === b.userId &&
      a.source?.kind === b.source?.kind &&
      a.source?.id === b.source?.id &&
      a.source?.shift === b.source?.shift,
  );
}

/** Merges neighbours that touch and are the same, keeping the first one's source. */
function join(segments: Segment[], same: (a: Segment, b: Segment) => boolean): Segment[] {
  const joined: Segment[] = [];
  for (const segment of segments) {
    const last = joined.at(-1);
    if (last && last.end === segment.start && same(last, segment)) last.end = segment.end;
    else joined.push({ ...segment });
  }
  return joined;
}

const newestFirst = (a: Override, b: Override) =>
  Date.parse(b.createdAt) - Date.parse(a.createdAt) || compare(b.id, a.id);

const highestFirst = (a: Layer, b: Layer) => b.priority - a.priority || compare(b.id, a.id);

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
