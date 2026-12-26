"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, CalendarPlus, Ellipsis, Pencil, UserRoundPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { CalendarDialog, type CalendarSubject } from "@/components/calendar-dialog";
import { ConfirmDialog, type Confirmation } from "@/components/confirm";
import { PageHeader } from "@/components/page-header";
import { Person } from "@/components/person";
import { PersonCard } from "@/components/person-card";
import { Empty, Panel } from "@/components/section";
import { SwapDialog, type SwapDraft } from "@/components/swaps/swap-dialog";
import { Time } from "@/components/time";
import { TimelineControls } from "@/components/timeline/controls";
import { overlaps, toInterval, toSegments } from "@/components/timeline/geometry";
import { ScheduleTimeline, type TimelineRow } from "@/components/timeline/schedule-timeline";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { handoffs, resolve } from "@/engine/resolve";
import type { Interval, Segment } from "@/engine/types";
import { useBoard } from "@/hooks/use-board";
import { useTimelineView } from "@/hooks/use-timeline-view";
import { useTransientState } from "@/hooks/use-transient-state";
import { request } from "@/lib/api";
import { describeLayer } from "@/lib/describe-layer";
import { useSchedule, useSession, useTeams, useUsers } from "@/lib/directory";
import { useNow } from "@/lib/now";
import { firstName } from "@/lib/people";
import { queries } from "@/lib/queries";
import { DAY, iso, length, span, zoneCity } from "@/lib/time";
import type { Schedule, ScheduleOverride, Timeline } from "@/lib/types";
import { cn } from "@/lib/utils";

import { Identifiers } from "./identifiers";
import { LayerSummary } from "./layer-summary";
import { OverrideDialog, reasons, type OverrideDraft } from "./override-dialog";
import { ShiftList } from "./shift-list";
import { useShiftActions, type ShiftAction } from "./use-shift-actions";

/** `id` can also be one of the schedule's identifiers. */
export function ScheduleDetail({ id }: { id: string }) {
  const schedule = useSchedule(id);
  if (!schedule) {
    return (
      <Empty title="This schedule is not here" action={<Button asChild><Link href="/schedules">All schedules</Link></Button>}>
        It may have been archived, or the link may be wrong.
      </Empty>
    );
  }
  // An alias in the address can be pointed elsewhere while this is open.
  return <Detail key={schedule.id} schedule={schedule} />;
}

function Detail({ schedule }: { schedule: Schedule }) {
  const client = useQueryClient();
  const router = useRouter();
  const { canRespond, canConfigure } = useSession();
  const team = useTeams().get(schedule.teamId);
  const users = useUsers();
  const now = useNow(60_000);
  const timeline = useTimelineView();
  const { range, zone, view } = timeline;
  const { data, isPlaceholderData } = useQuery({
    ...queries.timeline(schedule.id, { from: iso(range.start - margin), to: iso(range.end + margin) }),
    placeholderData: keepPreviousData,
  });

  const [override, setOverride] = useTransientState<OverrideDraft | null>(null);
  const [swap, setSwap] = useTransientState<SwapDraft | null>(null);
  const [confirmation, setConfirmation] = useTransientState<Confirmation | null>(null);
  const [calendar, setCalendar] = useTransientState<CalendarSubject | null>(null);
  const actionsFor = useShiftActions(schedule, data?.overrides ?? [], { override: setOverride, swap: setSwap, confirm: setConfirmation });

  const final = data ? toSegments(data.final) : [];
  const why = (shift: Segment) => reasonsFor(shift, final, schedule, data?.overrides ?? []);
  const archive = () =>
    setConfirmation({
      title: `Archive ${schedule.name}?`,
      description: `Nobody will be on call for it from now on, and its identifiers will stop working. ${
        schedule.aliases.length > 0 ? "If an alias is still needed, point it to another schedule first. " : ""
      }Its history stays in analytics.`,
      action: "Archive schedule",
      run: async () => {
        await request("DELETE", `/schedules/${schedule.id}`);
        router.push("/schedules");
        for (const key of ["schedules", "oncall", "users"]) void client.invalidateQueries({ queryKey: [key] });
        toast.success(`${schedule.name} is archived`);
      },
    });

  return (
    <>
      <PageHeader
        title={schedule.name}
        actions={
          <>
            {canRespond && (
              <Button size="lg" onClick={() => setOverride({ scheduleId: schedule.id, start: roundUp(now), end: roundUp(now) + DAY })}>
                <UserRoundPlus /> Override
              </Button>
            )}
            {canConfigure(schedule.teamId) && (
              <Button size="lg" variant="outline" asChild><Link href={`/schedules/${schedule.id}/edit`}><Pencil /> Edit</Link></Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button size="icon-lg" variant="outline" aria-label="More actions"><Ellipsis /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem onSelect={() => setCalendar({ scheduleId: schedule.id, name: schedule.name })}><CalendarPlus /> Add to calendar</DropdownMenuItem>
                {canConfigure(schedule.teamId) && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={archive}><Archive /> Archive schedule</DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      >
        <p>{schedule.description}</p>
        <p className="text-sm">{team?.name} team, runs on {zoneCity(schedule.timezone)} time</p>
      </PageHeader>

      <OnCallNowLine scheduleId={schedule.id} />

      <Panel className="overflow-hidden">
        <div className="border-b px-4 py-3"><TimelineControls timeline={timeline} /></div>
        {!data ? <Skeleton className="m-4 h-56" /> : (
          <ScheduleTimeline
            view={view}
            range={range}
            rows={rowsOf(data, schedule, range)}
            final={final}
            className={cn("transition-opacity", isPlaceholderData && "opacity-50")}
            onDrag={canRespond ? ({ start, end }) => setOverride({ scheduleId: schedule.id, start, end }) : undefined}
            renderShift={(shift, close) => <ShiftCard shift={shift} why={why(shift)} actions={actionsFor(shift)} close={close} />}
          />
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><span className="gap-hatch h-3 w-5 rounded-[3px]" /> Nobody on call</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-5 rounded-[3px] border border-dashed border-foreground/50" /> Covered by something above</span>
          {canRespond && <span className="hidden sm:inline">Drag across the final schedule to override part of it.</span>}
        </div>
      </Panel>

      {data?.conflicts.filter((c) => Date.parse(c.end) > now && overlaps(toInterval(c), range)).map((conflict) => (
        <p key={conflict.start + conflict.userId} className="mt-3 rounded-lg bg-caution-soft px-4 py-2.5 text-sm text-caution">
          {users.get(conflict.userId)?.name} is on call during time off, {span(conflict.start, conflict.end, zone)}.
        </p>
      ))}

      <div className="mt-8 grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        {data ? <ShiftList shifts={handoffs(final).filter((shift) => overlaps(shift, range))} why={why} actionsFor={actionsFor} /> : <Skeleton className="h-80" />}
        <div className="grid min-w-0 gap-8">
          <LayerSummary schedule={schedule} />
          <Identifiers schedule={schedule} />
        </div>
      </div>

      <OverrideDialog draft={override} onClose={() => setOverride(null)} />
      <SwapDialog draft={swap} onClose={() => setSwap(null)} />
      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
      <CalendarDialog subject={calendar} onClose={() => setCalendar(null)} />
    </>
  );
}

/** Loaded either side of what is on show, so that shifts have their real start and end and not the edge of the screen. */
const margin = 35 * DAY;

const roundUp = (now: number) => Math.ceil(now / 900_000) * 900_000;

/** One row per layer, under one for overrides. Overrides and old layers only appear where there are any. */
function rowsOf(data: Timeline, schedule: Schedule, range: Interval): TimelineRow[] {
  const overrides = resolve([], data.overrides, { start: Date.parse(data.from), end: Date.parse(data.to) }).filter((segment) => segment.userId !== null);
  const layers = data.layers.map((row) => {
    const layer = schedule.layers.find((l) => l.id === row.id);
    return { id: row.id, name: row.name, detail: layer ? describeLayer(layer) : "No longer in use", segments: toSegments(row.shifts) };
  });
  const current = new Set(schedule.layers.map((layer) => layer.id));
  return [{ id: "overrides", name: "Overrides", detail: "Beat every layer", segments: overrides }, ...layers].filter(
    (row) => current.has(row.id) || row.segments.some((segment) => overlaps(segment, range)),
  );
}

/** Why someone is on call for a shift: the layers and overrides that make it up. */
function reasonsFor(shift: Segment, final: Segment[], schedule: Schedule, overrides: ScheduleOverride[]): string {
  const sources = final.filter((s) => s.start < shift.end && s.end > shift.start).map(({ source }) => {
    if (source?.kind === "layer") return schedule.layers.find((l) => l.id === source.id)?.name ?? "an earlier layer";
    const o = overrides.find((candidate) => candidate.id === source?.id);
    return o ? `override (${reasons[o.reason].toLowerCase()}${o.note && o.reason !== "swap" ? `: ${o.note}` : ""})` : "override";
  });
  return [...new Set(sources)].join(" and ");
}

function OnCallNowLine({ scheduleId }: { scheduleId: string }) {
  const { board } = useBoard();
  const users = useUsers();
  const entry = board?.find((e) => e.scheduleId === scheduleId);
  if (!entry) return <Skeleton className="mb-5 h-9 w-96 max-w-full" />;
  const { current, next } = entry;
  return (
    <div className="mb-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">
      {current ? <PersonCard id={current.userId} className="text-lg text-foreground" /> : <span className="text-lg font-semibold text-alarm">Nobody</span>}
      <span>
        is on call now{current?.until && <>, until <Time at={current.until} className="font-semibold text-foreground" /></>}
        {current?.until && next?.since === current.until && `, then ${firstName(users.get(next.userId)?.name ?? "someone else")}`}
        {current?.until && next?.since !== current.until && <span className="font-semibold text-alarm">, then nobody</span>}
        {!current && next?.since && <>. {firstName(users.get(next.userId)?.name ?? "Someone")} starts <Time at={next.since} className="font-semibold text-foreground" /></>}.
      </span>
    </div>
  );
}

function ShiftCard({ shift, why, actions, close }: { shift: Segment; why: string; actions: ShiftAction[]; close: () => void }) {
  const { zone } = useTimelineView();
  return (
    <>
      <div>
        <p className="font-semibold">{shift.userId === null ? <span className="text-alarm">Nobody is on call</span> : <Person id={shift.userId} />}</p>
        <p className="mt-1.5">{span(shift.start, shift.end, zone)}</p>
        <p className="text-muted-foreground">{length(shift.end - shift.start)}{shift.userId !== null && `, ${why}`}</p>
      </div>
      {actions.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {actions.map(({ label, icon: Icon, run }) => (
            <Button key={label} variant="outline" onClick={() => { close(); run(); }}><Icon /> {label}</Button>
          ))}
        </div>
      )}
    </>
  );
}
