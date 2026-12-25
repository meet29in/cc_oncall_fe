"use client";

import { useNow } from "@/lib/now";
import { clock, dayAndClock, iso, nearDayAndClock, relative, toMillis, type TimeLike } from "@/lib/time";
import { useDisplayZone } from "@/lib/zone";

/** An instant as a clock time in the display timezone. Hovering shows it in UTC. */
export function Time({ at, format = "near", className }: {
  at: TimeLike;
  /** near: "tomorrow, 09:00". full: "Mon 28 Dec, 09:00". clock: "09:00". */
  format?: "near" | "full" | "clock";
  className?: string;
}) {
  const { zone } = useDisplayZone();
  const now = useNow(60_000);
  const text = { near: () => nearDayAndClock(at, zone, now), full: () => dayAndClock(at, zone), clock: () => clock(at, zone) }[format]();
  return (
    <time dateTime={iso(toMillis(at))} title={`${dayAndClock(at, "UTC")} UTC`} className={className}>
      {text}
    </time>
  );
}

/** "in 45 min" or "2 h ago", kept up to date. */
export function RelativeTime({ at, className }: { at: TimeLike; className?: string }) {
  const { zone } = useDisplayZone();
  const now = useNow();
  return (
    <time dateTime={iso(toMillis(at))} title={dayAndClock(at, zone)} className={className}>
      {relative(at, now)}
    </time>
  );
}
