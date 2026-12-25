import { DateTime } from "luxon";

import type { Layer, Restriction } from "@/engine/types";

/* Rotation rules in words. */

export const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type Cadence = Pick<Layer, "shiftLength" | "shiftUnit">;

/** "Daily", "Weekly", "Every 2 weeks" or "Every 12 hours". */
export function describeCadence({ shiftLength: n, shiftUnit }: Cadence): string {
  if (shiftUnit === "hours") return n === 1 ? "Hourly" : `Every ${n} hours`;
  if (n === 1) return "Daily";
  if (n === 7) return "Weekly";
  return n % 7 === 0 ? `Every ${n / 7} weeks` : `Every ${n} days`;
}

/** "Weekly, Mondays at 09:00". Only whole weeks always hand off on the same day. */
export function describeRotation(layer: Cadence & Pick<Layer, "anchorDate" | "handoffTime">): string {
  const cadence = describeCadence(layer);
  if (layer.shiftUnit === "hours") return `${cadence} from ${layer.handoffTime}`;
  const date = DateTime.fromISO(layer.anchorDate, { locale: "en-GB" });
  return layer.shiftLength % 7 === 0 && date.isValid ? `${cadence}, ${date.weekdayLong}s at ${layer.handoffTime}` : `${cadence} at ${layer.handoffTime}`;
}

/** "Mon–Fri", "Sat, Sun" or "every day". */
export function describeDays(days: number[]): string {
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  if (sorted.length === 7) return "every day";
  const runs: number[][] = [];
  for (const day of sorted) {
    const run = runs.at(-1);
    if (run && run.at(-1) === day - 1) run.push(day);
    else runs.push([day]);
  }
  const name = (day: number) => weekdays[day - 1];
  return runs.map((run) => (run.length > 2 ? `${name(run[0])}–${name(run.at(-1)!)}` : run.map(name).join(", "))).join(", ");
}

/** "Mon–Fri, 09:00–17:00", "Sat, Sun" for whole days, "Sat, Sun, 24 h from 09:00", or "09:00–17:00 every day". */
export function describeRestriction({ days, start, end }: Restriction): string {
  if (start === "00:00" && end === "00:00") return describeDays(days);
  if (start === end) return `${describeDays(days)}, 24 h from ${start}`;
  return new Set(days).size === 7 ? `${start}–${end} every day` : `${describeDays(days)}, ${start}–${end}`;
}

/** The one thing to know about a layer, where there is only room for one. */
export function describeLayer(layer: Omit<Layer, "priority">): string {
  if (layer.restrictions.length === 0) return describeRotation(layer);
  if (layer.restrictions.length === 1) return describeRestriction(layer.restrictions[0]);
  return "Only at certain times";
}
