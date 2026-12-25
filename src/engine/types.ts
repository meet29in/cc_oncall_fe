/** Milliseconds since the Unix epoch. */
export type Instant = number;

/** The half-open span [start, end). */
export interface Interval {
  start: Instant;
  end: Instant;
}

/** One rotation. Every date and time in it is read on clocks in `timezone`. */
export interface Layer {
  id: string;
  /** Higher wins. */
  priority: number;
  /** IANA name, such as "Europe/Berlin". */
  timezone: string;
  /**
   * The date ("2026-01-05") and time ("09:00") at which `members[0]` takes over.
   * Shifts repeat from there in both directions.
   */
  anchorDate: string;
  handoffTime: string;
  shiftLength: number;
  shiftUnit: "hours" | "days";
  members: string[];
  /** When the layer applies. An empty list means always. */
  restrictions: Restriction[];
  /** ISO timestamps. */
  effectiveFrom: string;
  effectiveUntil: string | null;
}

/**
 * A window that opens on each of `days` (1 is Monday, 7 is Sunday). If `end` is not
 * after `start` it runs into the next day, so 17:00–09:00 is overnight and
 * 00:00–00:00 is the whole day.
 */
export interface Restriction {
  days: number[];
  start: string;
  end: string;
}

/** Puts `userId` on call from start to end, whatever the layers say. */
export interface Override {
  id: string;
  userId: string;
  /** ISO timestamps. */
  start: string;
  end: string;
  createdAt: string;
}

/** Why someone is on call. */
export interface Source {
  kind: "layer" | "override";
  id: string;
  /** Counts handoffs from the layer's anchor. Zero for overrides. */
  shift: number;
}

/** A stretch of time with one person on call, or a gap if `userId` is null. */
export interface Segment extends Interval {
  userId: string | null;
  source: Source | null;
}
