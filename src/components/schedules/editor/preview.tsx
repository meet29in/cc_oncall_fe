"use client";

import { useQuery } from "@tanstack/react-query";
import { CircleAlert, TriangleAlert, UserRoundX } from "lucide-react";

import { Panel, Section } from "@/components/section";
import { TimelineControls } from "@/components/timeline/controls";
import { ScheduleTimeline } from "@/components/timeline/schedule-timeline";
import { gaps, layerTimeline, onCallAt, resolve } from "@/engine/resolve";
import type { Override } from "@/engine/types";
import { useTimelineView } from "@/hooks/use-timeline-view";
import { describeLayer } from "@/lib/describe-layer";
import { useUsers } from "@/lib/directory";
import { useNow } from "@/lib/now";
import { firstName } from "@/lib/people";
import { optional, queries } from "@/lib/queries";
import { DAY, MINUTE, iso, length, span, startOfDay } from "@/lib/time";
import type { Schedule } from "@/lib/types";

import { agreesWithServer, missing, toEngine, type DraftLayer } from "./draft";

const weeks = 28 * DAY;

/**
 * What the schedule would be if it were saved now. The browser works this out by itself,
 * by the same rules as the server, so it keeps up with every keystroke.
 */
export function Preview({ layers, saved }: { layers: DraftLayer[]; saved?: Schedule }) {
  const users = useUsers();
  const now = useNow(60_000);
  const timeline = useTimelineView();
  const { range, view, zone } = timeline;
  const today = startOfDay(now, zone);
  const horizon = Math.max(now + weeks, range.end);
  const { data, isError } = useQuery({ ...optional(queries.timeline(saved?.id ?? "", { from: iso(today), to: iso(startOfDay(horizon, zone, 1)) })), enabled: !!saved });

  const overrides = (data?.overrides ?? []) as Override[];
  const engine = toEngine(layers, now);
  const ahead = { start: now, end: horizon };
  const final = resolve(engine, overrides, ahead);
  // Shifts are set in whole minutes, so anything shorter only comes from this clock being a little behind.
  const uncovered = gaps(final).filter((gap) => gap.start < now + weeks && gap.end - gap.start >= MINUTE);
  const unfinished = layers.filter((layer) => missing(layer));

  const before = saved && onCallAt(saved.layers, overrides, now).userId;
  const after = onCallAt(engine, overrides, now).userId;
  const nameOf = (id: string | null | undefined) => (id ? firstName(users.get(id)?.name ?? "someone") : "nobody");
  const rows = layers.toReversed().map((layer) => ({
    id: layer.key,
    name: layer.name || "Unnamed layer",
    detail: missing(layer) ? "Not finished" : describeLayer(layer),
    segments: layerTimeline(engine.filter((l) => l.id === layer.key), ahead),
  }));
  if (overrides.length > 0) rows.unshift({ id: "overrides", name: "Overrides", detail: "Not part of this edit", segments: resolve([], overrides, ahead).filter((s) => s.userId) });

  return (
    <Section title="Preview" note="From now on. The past stays as it was.">
      <Panel className="overflow-hidden">
        <div className="border-b px-3 py-2.5"><TimelineControls timeline={timeline} /></div>
        <ScheduleTimeline view={view} range={range} rows={rows} final={final} />
      </Panel>
      <ul className="mt-3 grid gap-2 text-sm" aria-live="polite">
        {isError && !data && <Notice icon={TriangleAlert} tone="caution">The overrides on this schedule did not load, so this preview leaves them out.</Notice>}
        {saved && data && !agreesWithServer(saved, data, now) && (
          <Notice icon={TriangleAlert} tone="caution">
            This browser and the server disagree about when clocks change in one of these timezones, so some handoffs here may be an hour out. The server’s times are
            the ones that count. Updating the browser usually fixes it.
          </Notice>
        )}
        {saved && before !== after && (
          <Notice icon={CircleAlert} tone="caution">
            {after ? `Saving puts ${nameOf(after)} on call at once${before ? `, in place of ${nameOf(before)}` : ""}.` : `Saving takes ${nameOf(before)} off call at once, and leaves nobody.`}
          </Notice>
        )}
        {unfinished.map((layer) => (
          <Notice key={layer.key} icon={CircleAlert} tone="plain">{layer.name || "A layer"} is not in the preview yet, because {missing(layer)}.</Notice>
        ))}
        {engine.length > 0 && uncovered.length > 0 && (
          <Notice icon={UserRoundX} tone="alarm">
            Nobody is on call {uncovered.length === 1 ? "for a time" : `at ${uncovered.length} times`} in the next four weeks. The first is {span(uncovered[0].start, uncovered[0].end, zone)}, for{" "}
            {length(uncovered[0].end - uncovered[0].start)}.
          </Notice>
        )}
        {engine.length > 0 && uncovered.length === 0 && <li className="text-muted-foreground">Someone is on call at every moment of the next four weeks.</li>}
      </ul>
    </Section>
  );
}

const tones = { alarm: "bg-alarm-soft text-alarm", caution: "bg-caution-soft text-caution", plain: "bg-muted text-muted-foreground" };

function Notice({ icon: Icon, tone, children }: { icon: typeof CircleAlert; tone: keyof typeof tones; children: React.ReactNode }) {
  return (
    <li className={`flex gap-2.5 rounded-lg px-3 py-2.5 ${tones[tone]}`}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </li>
  );
}
