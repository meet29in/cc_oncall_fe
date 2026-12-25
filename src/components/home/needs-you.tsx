"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, CalendarX2, Check, Siren, UserRoundX, type LucideIcon } from "lucide-react";
import Link from "next/link";

import { useIncidentAction } from "@/components/incidents/use-incident-action";
import type { OverrideDraft } from "@/components/schedules/override-dialog";
import { Panel } from "@/components/section";
import type { SwapDraft } from "@/components/swaps/swap-dialog";
import { Button } from "@/components/ui/button";
import { isIn, needsCover } from "@/lib/board";
import { useSchedules, useSession, useUsers } from "@/lib/directory";
import { useNow } from "@/lib/now";
import { optional, queries } from "@/lib/queries";
import { length, relative, span } from "@/lib/time";
import type { BoardEntry, Incident } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useDisplayZone } from "@/lib/zone";

/** Everything waiting on this person, most urgent first, each with the button that deals with it. */
export function NeedsYou({ board, onOverride, onSwap }: {
  board: BoardEntry[];
  onOverride: (draft: OverrideDraft) => void;
  onSwap: (draft: SwapDraft) => void;
}) {
  const { user, teams, canRespond } = useSession();
  const { zone } = useDisplayZone();
  const users = useUsers();
  const schedules = useSchedules();
  const { data: incidents = [] } = useQuery(queries.incidents({ status: "triggered,acknowledged", mine: true }));
  const { data: swaps = [] } = useQuery(queries.swaps);

  const yours = incidents.filter((i) => i.status === "triggered" || i.acknowledgedBy === user.id);
  const asks = swaps.filter((swap) => swap.status === "pending" && swap.teammateId === user.id);
  const conflicts = needsCover(board.flatMap((entry) => entry.conflicts), swaps, user.id);
  const gaps = !canRespond ? [] : board
    .filter((entry) => entry.gaps.length > 0 && (isIn(entry, user.id) || (schedules.get(entry.scheduleId)?.teamId ?? "") in teams));

  if (yours.length + asks.length + conflicts.length + gaps.length === 0) return null;
  return (
    <section aria-labelledby="needs-you" className="mt-6">
      <h2 id="needs-you" className="sr-only">Needs you</h2>
      <Panel className="divide-y overflow-hidden">
        {yours.map((incident) => <IncidentRow key={incident.id} incident={incident} />)}
        {asks.map((swap) => (
          <Row key={swap.id} icon={ArrowLeftRight} title={`${users.get(swap.requesterId)?.name} asks you to take a shift`}
            detail={`${schedules.get(swap.scheduleId)?.name}, ${span(swap.give.start, swap.give.end, zone)}`}>
            <Button variant="outline" size="lg" asChild><Link href="/swaps">Answer</Link></Button>
          </Row>
        ))}
        {conflicts.map(({ conflict, start, end }) => (
          <Row key={conflict.scheduleId + start} icon={CalendarX2} title="You are on call during your time off"
            detail={`${schedules.get(conflict.scheduleId)?.name}, ${span(start, end, zone)}`}>
            <Button variant="outline" size="lg" onClick={() => onSwap({ scheduleId: conflict.scheduleId, start, end })}>Find cover</Button>
          </Row>
        ))}
        {gaps.map(({ scheduleId, gaps: [first, ...more] }) => (
          <Row key={scheduleId} icon={UserRoundX} alarm title={`Nobody is on call for ${schedules.get(scheduleId)?.name}`}
            detail={`${span(first.start, first.end, zone)} (${length(Date.parse(first.end) - Date.parse(first.start))})${more.length > 0 ? ` and ${more.length} more this week` : ""}`}>
            <Button variant="outline" size="lg" onClick={() => onOverride({ scheduleId, start: Date.parse(first.start), end: Date.parse(first.end), reason: "other" })}>
              Cover it
            </Button>
          </Row>
        ))}
      </Panel>
    </section>
  );
}

function Row({ icon: Icon, title, detail, alarm = false, className, children }: {
  icon: LucideIcon;
  title: React.ReactNode;
  detail: React.ReactNode;
  alarm?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3", className)}>
      <Icon className={cn("size-5 shrink-0", alarm ? "text-alarm" : "text-muted-foreground")} aria-hidden />
      <div className="min-w-0 flex-1 basis-60">
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-muted-foreground">{detail}</p>
      </div>
      {children}
    </div>
  );
}

function IncidentRow({ incident }: { incident: Incident }) {
  const now = useNow();
  const { data: services = [] } = useQuery(optional(queries.services));
  const act = useIncidentAction(incident.id);
  const triggered = incident.status === "triggered";
  return (
    <Row
      icon={Siren}
      alarm={triggered}
      className={triggered ? "bg-alarm-soft" : undefined}
      title={<Link href={`/incidents/${incident.id}`} className="hover:underline">{incident.title}</Link>}
      detail={
        <>
          {services.find((s) => s.id === incident.serviceId)?.name}, #{incident.number}.{" "}
          {triggered ? `Triggered ${relative(incident.triggeredAt, now)}, nobody has it yet.` : `You acknowledged it ${relative(incident.acknowledgedAt!, now)}.`}
        </>
      }
    >
      {triggered ? (
        <Button size="lg" className="px-4 max-sm:h-11 max-sm:w-full" disabled={act.isPending} onClick={() => act.mutate("acknowledge")}>
          <Check /> Acknowledge
        </Button>
      ) : (
        <Button size="lg" variant="outline" disabled={act.isPending} onClick={() => act.mutate("resolve")}>Resolve</Button>
      )}
    </Row>
  );
}
