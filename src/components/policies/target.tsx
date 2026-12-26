"use client";

import { CalendarRange, Signpost, Users } from "lucide-react";
import Link from "next/link";

import { Person } from "@/components/person";
import { useBoard } from "@/hooks/use-board";
import { canBePaged, useSchedule, useTeams, useUsers } from "@/lib/directory";
import type { Target } from "@/lib/types";

/** Who a step pages. For a schedule, or an alias that points to one, it also says who that is at the moment. */
export function TargetName({ target }: { target: Target }) {
  const schedule = useSchedule(target.id);
  const teams = useTeams();
  const { board } = useBoard();
  const users = useUsers();
  if (target.type === "user") return <Person id={target.id} />;
  if (target.type === "team") {
    const team = teams.get(target.id);
    return (
      <span className="inline-flex items-center gap-1.5">
        <Users className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        {team ? `Everyone in ${team.name} (${team.members.filter((m) => canBePaged(users.get(m.userId))).length})` : "A team that no longer exists"}
      </span>
    );
  }
  const alias = target.type === "identifier" && target.id;
  if (!schedule) return <span className="wrap-anywhere text-alarm">{alias ? `${alias}, which has been removed` : "A schedule that no longer exists"}</span>;
  const current = board?.find((entry) => entry.scheduleId === schedule.id)?.current;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
      {alias ? (
        <>
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <Signpost className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 wrap-anywhere">{alias}</span>
          </span>{" "}
          <span className="text-muted-foreground">points to</span>{" "}
        </>
      ) : <CalendarRange className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
      <Link href={`/schedules/${schedule.id}`} className="hover:underline">{schedule.name}</Link>{" "}
      {board && (
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          now {current ? <Person id={current.userId} /> : <span className="font-semibold text-alarm">nobody</span>}
        </span>
      )}
    </span>
  );
}
