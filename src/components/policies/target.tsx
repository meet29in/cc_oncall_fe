"use client";

import { CalendarRange, Users } from "lucide-react";
import Link from "next/link";

import { Person } from "@/components/person";
import { useBoard } from "@/hooks/use-board";
import { canBePaged, useSchedules, useTeams, useUsers } from "@/lib/directory";
import type { Target } from "@/lib/types";

/** Who a step pages, and for a schedule, who that is at the moment. */
export function TargetName({ target }: { target: Target }) {
  const schedules = useSchedules();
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
  const schedule = schedules.get(target.id);
  if (!schedule) return <span className="text-alarm">A schedule that no longer exists</span>;
  const current = board?.find((entry) => entry.scheduleId === target.id)?.current;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
      <CalendarRange className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <Link href={`/schedules/${target.id}`} className="hover:underline">{schedule.name}</Link>
      {board && (
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          now {current ? <Person id={current.userId} /> : <span className="font-semibold text-alarm">nobody</span>}
        </span>
      )}
    </span>
  );
}
