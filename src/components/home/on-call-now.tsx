"use client";

import Link from "next/link";

import { PersonCard } from "@/components/person-card";
import { Panel, Section } from "@/components/section";
import { RelativeTime, Time } from "@/components/time";
import { useSchedules, useTeams } from "@/lib/directory";
import { useNow } from "@/lib/now";
import type { BoardEntry } from "@/lib/types";

/** Whom to call about anything, at this moment, whatever the board next to it is filtered to. */
export function OnCallNow({ board }: { board: BoardEntry[] }) {
  const teams = useTeams();
  const schedules = useSchedules();
  const now = useNow();
  const byTeam = Map.groupBy(board, (entry) => schedules.get(entry.scheduleId)?.teamId ?? "");
  return (
    <Section title="Who is on call now" note={<Time at={now} format="clock" />}>
      <Panel className="divide-y">
        {[...byTeam].map(([teamId, entries]) => (
          <div key={teamId} className="px-4 py-3">
            <h3 className="text-xs text-muted-foreground">{teams.get(teamId)?.name}</h3>
            <ul>
              {entries.map(({ scheduleId, current, next }) => (
                <li key={scheduleId} className="mt-2">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <Link href={`/schedules/${scheduleId}`} className="truncate hover:underline">{schedules.get(scheduleId)?.name}</Link>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {current?.until && <>until <Time at={current.until} /></>}
                      {!current && next?.since && <>starts <RelativeTime at={next.since} /></>}
                    </span>
                  </div>
                  {current ? <PersonCard id={current.userId} className="mt-1" /> : <p className="mt-1 font-semibold text-alarm">Nobody</p>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Panel>
    </Section>
  );
}
