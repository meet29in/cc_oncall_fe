"use client";

import { Plus } from "lucide-react";
import Link from "next/link";

import { Board } from "@/components/home/board";
import { AddTeamFirst } from "@/components/home/getting-started";
import { PageHeader } from "@/components/page-header";
import { Empty, Panel } from "@/components/section";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useBoard } from "@/hooks/use-board";
import { useTransientState } from "@/hooks/use-transient-state";
import { everyone } from "@/lib/board";
import { useSession, useTeams } from "@/lib/directory";

import { OverrideDialog, type OverrideDraft } from "./override-dialog";

export function SchedulesPage() {
  const { board, range } = useBoard();
  const { canConfigure } = useSession();
  const teams = useTeams();
  const [override, setOverride] = useTransientState<OverrideDraft | null>(null);
  const create = [...teams.keys()].some(canConfigure) && <Button size="lg" asChild><Link href="/schedules/new"><Plus /> New schedule</Link></Button>;
  return (
    <>
      <PageHeader title="Schedules" actions={create}>
        Who takes which shift. Open one to see its layers, or to cover part of it.
      </PageHeader>
      {!board && <Skeleton className="h-96" />}
      {board?.length === 0 && <Panel><Empty title="No schedules yet" action={create || <AddTeamFirst />}>A schedule decides who is on call, and when they hand over.</Empty></Panel>}
      {board && board.length > 0 && <Board board={board} range={range} startWith={everyone} onOverride={setOverride} />}
      <OverrideDialog draft={override} onClose={() => setOverride(null)} />
    </>
  );
}
