"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { PersonCard } from "@/components/person-card";
import type { OverrideDraft } from "@/components/schedules/override-dialog";
import { Empty, Panel, Section } from "@/components/section";
import { RelativeTime, Time } from "@/components/time";
import { daysIn, place, placeStyle, toSegments } from "@/components/timeline/geometry";
import { DayLines, NowLine, Strip } from "@/components/timeline/strip";
import { Button } from "@/components/ui/button";
import { handoffs } from "@/engine/resolve";
import type { Interval } from "@/engine/types";
import { everyone, matches, mine } from "@/lib/board";
import { useSchedules, useSession, useTeams, useUsers } from "@/lib/directory";
import { useNow } from "@/lib/now";
import { queries } from "@/lib/queries";
import { inZone, length } from "@/lib/time";
import type { BoardEntry, OnCallFilter } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useDisplayZone } from "@/lib/zone";

import { FilterBar } from "./filter-bar";

const columns = "lg:grid lg:grid-cols-[18rem_minmax(0,1fr)]";

/** The next seven days of every schedule that matches a filter. At first that is the ones you are in, unless you are never on call. */
export function Board({ board, range, startWith, onOverride }: {
  board: BoardEntry[];
  range: Interval;
  /** Shown at first, in place of your own favorite. */
  startWith?: OnCallFilter;
  onOverride: (draft: OverrideDraft) => void;
}) {
  const { user, canRespond } = useSession();
  const schedules = useSchedules();
  const teams = useTeams();
  const users = useUsers();
  const { data: saved = [] } = useQuery(queries.savedFilters);
  const [chosen, setChosen] = useState(startWith);
  const filter = chosen ?? saved.find((f) => f.isDefault)?.filter ?? (canRespond ? mine : everyone);

  const shown = board.filter((entry) => {
    const schedule = schedules.get(entry.scheduleId);
    const people = [...entry.memberIds, entry.current?.userId ?? ""].map((id) => users.get(id)?.name);
    const text = [schedule?.name, schedule?.identifier, ...(schedule?.aliases ?? []), teams.get(schedule?.teamId ?? "")?.name, ...people].join(" ");
    return matches({ entry, teamId: schedule?.teamId ?? "", text }, filter, user.id);
  });

  return (
    <Section title="On-call schedules" note={`${shown.length} of ${board.length}`}>
      <FilterBar filter={filter} saved={saved} onChange={setChosen} />
      <Panel className="overflow-hidden">
        {shown.length === 0 ? (
          <Empty
            title={filter.mine ? "You are not in any schedule that matches" : "No schedule matches"}
            action={<Button variant="outline" onClick={() => setChosen(everyone)}>Show everyone</Button>}
          />
        ) : (
          <>
            <div className={cn(columns, "border-b text-xs text-muted-foreground")} aria-hidden>
              <span className="max-lg:hidden" />
              <Days range={range} />
            </div>
            <ul className="divide-y">
              {shown.map((entry) => (
                <Row key={entry.scheduleId} entry={entry} range={range} onCover={canRespond ? onOverride : undefined} />
              ))}
            </ul>
          </>
        )}
      </Panel>
    </Section>
  );
}

function Days({ range }: { range: Interval }) {
  const { zone } = useDisplayZone();
  const now = useNow(60_000);
  return (
    <div className="relative h-8 max-lg:mx-4">
      {daysIn(range, zone).map((day) => (
        <span
          key={day.start}
          style={placeStyle(place(day, range)!)}
          className={cn("absolute inset-y-0 flex items-center border-l pl-1 whitespace-nowrap lg:pl-1.5", now >= day.start && now < day.end && "font-semibold text-foreground")}
        >
          {inZone(day.start, zone).toFormat("ccc d")}
        </span>
      ))}
    </div>
  );
}

function Row({ entry, range, onCover }: { entry: BoardEntry; range: Interval; onCover?: (draft: OverrideDraft) => void }) {
  const { user } = useSession();
  const { current, next, gaps, scheduleId } = entry;
  const now = useNow(60_000);
  const schedule = useSchedules().get(scheduleId);
  return (
    <li className={columns}>
      <div className="min-w-0 px-4 pt-3 pb-1.5 lg:pb-3">
        <Link href={`/schedules/${scheduleId}`} className="font-semibold hover:underline">{schedule?.name}</Link>
        <p className="text-xs wrap-anywhere text-muted-foreground">{schedule?.identifier}</p>
        <div className="mt-1 flex items-center justify-between gap-2 text-sm">
          {current ? <PersonCard id={current.userId} /> : <span className="font-semibold text-alarm">Nobody is on call</span>}
          <span className="shrink-0 text-xs text-muted-foreground">
            {current?.until && <>{length(Date.parse(current.until) - now)} left</>}
            {!current && next?.since && <>starts <RelativeTime at={next.since} /></>}
          </span>
        </div>
        {gaps.length > 0 && (
          <div className="mt-1.5 flex items-center justify-between gap-2 text-sm text-alarm">
            <span>
              Gap <Time at={gaps[0].start} />, {length(Date.parse(gaps[0].end) - Date.parse(gaps[0].start))}
              {gaps.length > 1 && `, and ${gaps.length - 1} more`}
            </span>
            {onCover && (
              <Button variant="destructive" size="xs" onClick={() => onCover({ scheduleId, start: Date.parse(gaps[0].start), end: Date.parse(gaps[0].end), reason: "other" })}>
                Cover<span className="sr-only"> the gap in {schedule?.name}</span>
              </Button>
            )}
          </div>
        )}
      </div>
      <div className="relative flex items-center overflow-hidden pt-1 pb-3 max-lg:mx-4 lg:py-0" aria-hidden>
        <DayLines range={range} />
        <Strip segments={handoffs(toSegments(entry.timeline))} range={range} emphasize={(id) => id === user.id} className="w-full" />
        <NowLine range={range} />
      </div>
    </li>
  );
}
