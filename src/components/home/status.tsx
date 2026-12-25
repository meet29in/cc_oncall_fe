"use client";

import { useQuery } from "@tanstack/react-query";
import { BellOff, BellRing } from "lucide-react";
import Link from "next/link";

import { Time } from "@/components/time";
import type { Interval } from "@/engine/types";
import { twoMonthsFrom } from "@/lib/board";
import { useSchedules, useSession, useUsers } from "@/lib/directory";
import { useNow } from "@/lib/now";
import { firstName } from "@/lib/people";
import { queries } from "@/lib/queries";
import { relative } from "@/lib/time";
import type { BoardEntry } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useDisplayZone } from "@/lib/zone";

/** The page's headline: whether you are on call, and until when. */
export function Status({ board }: { board: BoardEntry[] }) {
  const { user } = useSession();
  const schedules = useSchedules();
  const duties = board.flatMap((entry) => (entry.current?.userId === user.id ? [{ entry, duty: entry.current }] : []));
  const names = duties.map(({ entry }) => schedules.get(entry.scheduleId)?.name);
  const Icon = duties.length > 0 ? BellRing : BellOff;

  return (
    <header className="flex items-start gap-4">
      <span
        aria-hidden
        className={cn("mt-0.5 grid size-12 shrink-0 place-items-center rounded-xl", duties.length > 0 ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground")}
      >
        <Icon className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <h1 className="text-[1.625rem] leading-tight font-bold tracking-tight">
          {duties.length === 0 && "You are not on call"}
          {duties.length === 1 && `You are on call for ${names[0]}`}
          {duties.length === 2 && `You are on call for ${names[0]} and ${names[1]}`}
          {duties.length > 2 && `You are on call for ${duties.length} schedules`}
        </h1>
        {duties.length === 0 ? <NextShift /> : (
          <ul className="mt-1.5 grid gap-x-8 gap-y-3 sm:flex sm:flex-wrap">
            {duties.map(({ entry, duty }) => (
              <li key={entry.scheduleId} className="sm:w-96">
                <p className="text-muted-foreground">
                  {duties.length > 1 && <Link href={`/schedules/${entry.scheduleId}`} className="link text-foreground">{schedules.get(entry.scheduleId)?.name}</Link>}
                  {duties.length > 1 && " "}
                  {duty.until ? <>until <Time at={duty.until} className="font-semibold text-foreground" /></> : "with no end in sight"}
                  <Then entry={entry} />
                </p>
                {duty.since && duty.until && <Progress start={Date.parse(duty.since)} end={Date.parse(duty.until)} />}
              </li>
            ))}
          </ul>
        )}
      </div>
    </header>
  );
}

/** Who takes over, or that nobody does. */
function Then({ entry: { current, next } }: { entry: BoardEntry }) {
  const users = useUsers();
  if (!current?.until || !next) return null;
  if (next.since !== current.until) return <span className="font-semibold text-alarm">, then nobody</span>;
  return `, then ${firstName(users.get(next.userId)?.name ?? "someone else")}`;
}

/** How much of a shift is behind you. */
function Progress({ start, end }: Interval) {
  const now = useNow(60_000);
  return (
    <div className="mt-2 flex items-center gap-2.5 text-xs text-muted-foreground">
      <div aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, ((now - start) / (end - start)) * 100)}%` }} />
      </div>
      {relative(end, now).replace(/^in /, "")} left
    </div>
  );
}

function NextShift() {
  const { user } = useSession();
  const { zone } = useDisplayZone();
  const now = useNow(60_000);
  const schedules = useSchedules();
  const { data: shifts } = useQuery(queries.shifts(user.id, twoMonthsFrom(now, zone)));
  const next = shifts?.find((shift) => Date.parse(shift.start) > now);
  if (!shifts) return null;
  if (!next) return <p className="mt-1 text-muted-foreground">You have no shifts in the next two months.</p>;
  return (
    <p className="mt-1 text-muted-foreground">
      Your next shift is <Link href={`/schedules/${next.scheduleId}`} className="link text-foreground">{schedules.get(next.scheduleId)?.name}</Link>,{" "}
      <Time at={next.start} className="font-semibold text-foreground" />, {relative(next.start, now)}.
    </p>
  );
}
