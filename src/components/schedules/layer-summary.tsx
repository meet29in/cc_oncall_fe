"use client";

import { ArrowRight } from "lucide-react";

import { Person } from "@/components/person";
import { Panel, Section } from "@/components/section";
import { useNow } from "@/lib/now";
import { describeRestriction, describeRotation } from "@/lib/describe-layer";
import { dayAndClock, zoneName } from "@/lib/time";
import type { NamedLayer, Schedule } from "@/lib/types";
import { useDisplayZone } from "@/lib/zone";

/** How a schedule works, in words. */
export function LayerSummary({ schedule }: { schedule: Schedule }) {
  return (
    <Section title="How it works" note={schedule.layers.length > 1 ? "Higher layers win" : undefined}>
      <Panel>
        <ol className="divide-y">
          {schedule.layers.toReversed().map((layer) => <Layer key={layer.id} layer={layer} />)}
        </ol>
      </Panel>
    </Section>
  );
}

function Layer({ layer }: { layer: NamedLayer }) {
  const { zone } = useDisplayZone();
  const now = useNow(60_000);
  return (
    <li className="px-4 py-3 text-sm">
      <p className="font-semibold">{layer.name}</p>
      <p className="text-muted-foreground">
        {describeRotation(layer)}, {zoneName(layer.timezone, now)}
      </p>
      {layer.restrictions.map((r, i) => <p key={i} className="text-muted-foreground">Only {describeRestriction(r)}</p>)}
      {Date.parse(layer.effectiveFrom) > now && <p className="text-muted-foreground">Starts {dayAndClock(layer.effectiveFrom, zone)}</p>}
      {layer.effectiveUntil && <p className="text-muted-foreground">Ends {dayAndClock(layer.effectiveUntil, zone)}</p>}
      <ol className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1">
        {layer.members.map((id, i) => (
          <li key={i} className="inline-flex items-center gap-1.5">
            <Person id={id} short />
            {i < layer.members.length - 1 && <ArrowRight className="size-3 text-muted-foreground" aria-hidden />}
          </li>
        ))}
      </ol>
    </li>
  );
}
