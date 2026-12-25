import { DateTime, Duration } from "luxon";

import type { Instant, Layer, Override } from "../types";

/**
 * Answers "who is on call at t?" straight from the rules, the other way round from the
 * engine. The engine turns clock times into instants. This only ever reads clocks: it
 * takes the latest reading they have shown up to t and compares the rules with that. It
 * is slow and simple on purpose.
 */
export function oracle(layers: Layer[], overrides: Override[], t: Instant): string | null {
  const [override] = overrides
    .filter((o) => Date.parse(o.start) <= t && t < Date.parse(o.end))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || (a.id < b.id ? 1 : -1));
  if (override) return override.userId;

  for (const layer of layers.toSorted((a, b) => b.priority - a.priority)) {
    const user = onLayer(layer, t);
    if (user) return user;
  }
  return null;
}

function onLayer(layer: Layer, t: Instant): string | null {
  if (t < Date.parse(layer.effectiveFrom)) return null;
  if (layer.effectiveUntil && t >= Date.parse(layer.effectiveUntil)) return null;
  if (layer.members.length === 0) return null;

  const reading = latestReading(t, layer.timezone);
  const inWindow = layer.restrictions.some(({ days, start, end }) =>
    [reading.startOf("day"), reading.startOf("day").minus({ days: 1 })].some((opened) => {
      const opens = at(opened, start);
      const closes = end > start ? at(opened, end) : at(opened, end).plus({ days: 1 });
      return days.includes(opened.weekday) && opens <= reading && reading < closes;
    }),
  );
  if (layer.restrictions.length > 0 && !inWindow) return null;

  const anchor = DateTime.fromISO(`${layer.anchorDate}T${layer.handoffTime}`, { zone: "utc" });
  const step = Duration.fromObject({ [layer.shiftUnit]: layer.shiftLength }).toMillis();
  let handoff = anchor.toMillis();
  let member = 0;
  for (; handoff + step <= reading.toMillis(); member++) handoff += step;
  for (; handoff > reading.toMillis(); member--) handoff -= step;
  const count = layer.members.length;
  return layer.members[((member % count) + count) % count];
}

const at = (day: DateTime, time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  return day.set({ hour, minute });
};

/**
 * The furthest that clocks in the zone have got by t, as a zoneless (UTC) DateTime. It
 * differs from what they read at t only for a while after they go back.
 */
function latestReading(t: Instant, zone: string): DateTime {
  const readAt = (instant: Instant) => DateTime.fromMillis(instant, { zone }).setZone("utc", { keepLocalTime: true });
  const now = readAt(t);
  const minute = 60_000;
  if (DateTime.fromMillis(t - 180 * minute, { zone }).offset <= DateTime.fromMillis(t, { zone }).offset) return now;
  let latest = now;
  for (let back = 1; back <= 180; back++) latest = DateTime.max(latest, readAt(t - back * minute));
  return latest;
}
