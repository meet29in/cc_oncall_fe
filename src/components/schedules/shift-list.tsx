"use client";

import { useState } from "react";

import { Person } from "@/components/person";
import { Panel, Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import type { Segment } from "@/engine/types";
import { useSession } from "@/lib/directory";
import { useNow } from "@/lib/now";
import { length, span } from "@/lib/time";
import { cn } from "@/lib/utils";
import { useDisplayZone } from "@/lib/zone";

import type { ShiftAction } from "./use-shift-actions";

const few = 12;

/** The same shifts as the timeline, in words, with the same actions. */
export function ShiftList({ shifts, why, actionsFor }: { shifts: Segment[]; why: (shift: Segment) => string; actionsFor: (shift: Segment) => ShiftAction[] }) {
  const { zone } = useDisplayZone();
  const { user: me } = useSession();
  // To the second, or a layer that has just been saved would seem not to have begun.
  const now = useNow(1000);
  const [all, setAll] = useState(false);
  const current = shifts.filter((shift) => shift.end > now);
  // Look ahead first. What is over can be asked for.
  const relevant = current.length > 0 ? current : shifts;
  const shown = all ? shifts : relevant.slice(0, few);
  return (
    <Section title="Shifts in this period" note={`${shifts.length}`}>
      <Panel className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="sr-only">
            <tr><th>Who</th><th>When</th><th>Why</th><th>Actions</th></tr>
          </thead>
          <tbody className="divide-y">
            {shown.map((shift) => {
              const live = shift.start <= now && now < shift.end;
              return (
                <tr
                  key={shift.start}
                  className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5", shift.end <= now && "text-muted-foreground", shift.userId === null && "bg-alarm-soft text-alarm")}
                >
                  <td className={cn("w-44 min-w-0", shift.userId === me.id && "font-semibold")}>
                    {shift.userId === null ? <span className="font-semibold">Nobody</span> : <Person id={shift.userId} />}
                  </td>
                  <td className="flex-1 basis-72">
                    {span(shift.start, shift.end, zone)}
                    <span className={cn("block text-xs", shift.userId !== null && "text-muted-foreground")}>
                      {live ? `Now, ${length(shift.end - now)} left` : length(shift.end - shift.start)}
                      {shift.userId !== null && `, ${why(shift)}`}
                    </span>
                  </td>
                  <td className="ml-auto flex flex-wrap justify-end gap-1.5">
                    {actionsFor(shift).map((action) => (
                      <Button key={action.label} variant="ghost" size="sm" onClick={action.run}>
                        {action.label}<span className="sr-only">, {span(shift.start, shift.end, zone)}</span>
                      </Button>
                    ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {shown.length < shifts.length && (
          <div className="border-t p-2 text-center"><Button variant="ghost" onClick={() => setAll(true)}>Show all {shifts.length}</Button></div>
        )}
      </Panel>
    </Section>
  );
}
