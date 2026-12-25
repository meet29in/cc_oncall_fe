"use client";

import { useRef, useState } from "react";

import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { handoffs } from "@/engine/resolve";
import type { Interval, Segment } from "@/engine/types";
import { useSession, useUsers } from "@/lib/directory";
import { useNow } from "@/lib/now";
import { personStyle } from "@/lib/people";
import { clock, inZone, length, span } from "@/lib/time";
import { cn } from "@/lib/utils";
import { useDisplayZone } from "@/lib/zone";

import { daysIn, hoursIn, overlaps, place, placeStyle, snap, splitByOutcome } from "./geometry";
import { BarLabel, NowLine, barClass } from "./strip";
import type { View } from "./view";

export interface TimelineRow {
  id: string;
  name: string;
  detail?: string;
  segments: Segment[];
}

const columns = "@2xl:grid @2xl:grid-cols-[13rem_minmax(0,1fr)]";
const minWidth: Record<View, string> = { day: "min-w-[44rem]", week: "min-w-0", month: "min-w-[52rem]" };
const snapMinutes: Record<View, number> = { day: 15, week: 60, month: 360 };

/**
 * Layers stacked above the schedule they add up to. What a higher layer covers is
 * outlined, so reading down a column shows why someone is on call. Everything here is
 * also in the list of shifts, which is the version for keyboards and screen readers.
 */
export function ScheduleTimeline({ view, range, rows, final, onDrag, renderShift, className }: {
  view: View;
  range: Interval;
  /** From the top of the stack to the bottom. Shifts may stick out of the range, and are then cut off at its edge. */
  rows: TimelineRow[];
  final: Segment[];
  /** Called with the stretch of the final schedule that someone dragged across. */
  onDrag?: (range: Interval) => void;
  /** What clicking a shift opens. */
  renderShift?: (shift: Segment, close: () => void) => React.ReactNode;
  className?: string;
}) {
  const visible = (segment: Segment) => overlaps(segment, range);
  const shown = final.filter(visible);
  return (
    <div className={cn("@container overflow-x-auto overscroll-x-contain", className)} role="group" aria-label="Timeline">
      <div className={cn("relative isolate", minWidth[view])}>
        <Grid view={view} range={range} />
        <div className={columns}>
          <span className="@max-2xl:hidden" />
          <Axis view={view} range={range} />
        </div>
        {rows.map((row) => (
          <div key={row.id} className={cn(columns, "border-t")}>
            <RowLabel name={row.name} detail={row.detail} />
            <div className="relative mx-0 h-8 @max-2xl:mb-2 @2xl:my-2">
              {splitByOutcome(row.segments.filter(visible), shown).map((segment) => <Bar key={segment.start} segment={segment} range={range} ghost={!segment.wins} />)}
            </div>
          </div>
        ))}
        <div className={cn(columns, "border-t-2 border-foreground/25")}>
          <RowLabel name="Final schedule" detail="Who is really on call" strong />
          <FinalTrack view={view} range={range} segments={handoffs(final).filter(visible)} onDrag={onDrag} renderShift={renderShift} />
        </div>
        <div className="pointer-events-none absolute inset-y-0 right-0 left-0 @2xl:left-[13rem]"><NowLine range={range} /></div>
      </div>
    </div>
  );
}

function RowLabel({ name, detail, strong }: { name: string; detail?: string; strong?: boolean }) {
  return (
    <div className="sticky left-0 z-20 flex w-fit min-w-0 flex-col justify-center gap-x-2 bg-card px-4 @max-2xl:flex-row @max-2xl:items-baseline @max-2xl:justify-start @max-2xl:pt-2 @max-2xl:pb-1 @2xl:w-auto @2xl:border-r">
      <p className={cn("truncate text-sm", strong ? "font-bold" : "font-medium")}>{name}</p>
      {detail && <p className="truncate text-xs text-muted-foreground" title={detail}>{detail}</p>}
    </div>
  );
}

/** The columns behind the bars: hours of a day, or days with weekends shaded. */
function Grid({ view, range }: { view: View; range: Interval }) {
  const { zone } = useDisplayZone();
  const cells = view === "day" ? hoursIn(range) : daysIn(range, zone);
  return (
    <div aria-hidden className="absolute inset-y-0 right-0 left-0 -z-10 @2xl:left-[13rem]">
      {cells.map((cell) => {
        const local = inZone(cell.start, zone);
        return (
          <div
            key={cell.start}
            style={placeStyle(place(cell, range)!)}
            className={cn(
              "absolute inset-y-0 border-l first:border-l-0",
              view === "day" ? local.hour % 6 !== 0 && "border-border/45" : local.weekday > 5 && "bg-muted/70",
            )}
          />
        );
      })}
    </div>
  );
}

function Axis({ view, range }: { view: View; range: Interval }) {
  const { zone } = useDisplayZone();
  const now = useNow(60_000);
  const cells = view === "day" ? hoursIn(range).filter((h) => inZone(h.start, zone).hour % 2 === 0) : daysIn(range, zone);
  return (
    <div className="relative h-9 text-xs text-muted-foreground" aria-hidden>
      {cells.map((cell) => {
        const local = inZone(cell.start, zone);
        const today = view !== "day" && now >= cell.start && now < cell.end;
        const { left, width } = place(cell, range)!;
        return (
          <span
            key={cell.start}
            style={view === "day" ? { left: `${left}%` } : { left: `${left}%`, width: `${width}%` }}
            className={cn("absolute inset-y-0 flex items-center whitespace-nowrap", view === "month" ? "justify-center" : "pl-1.5", today && "font-bold text-foreground")}
          >
            {view === "day" && clock(cell.start, zone)}
            {view === "week" && local.toFormat("ccc d")}
            {view === "month" && (
              <span className="text-center leading-tight">
                <span className="block text-[0.625rem]">{local.toFormat("ccccc")}</span>
                {local.day}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

function Bar({ segment, range, ghost = false, tall = false }: { segment: Segment; range: Interval; ghost?: boolean; tall?: boolean }) {
  const { zone } = useDisplayZone();
  const { user: me } = useSession();
  const user = useUsers().get(segment.userId ?? "");
  const at = place(segment, range);
  if (!at) return null;
  const nobody = segment.userId === null;
  const name = nobody ? "Nobody" : (user?.name ?? "Someone who has left");
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          style={{ ...placeStyle(at), ...personStyle(user) }}
          className={cn(
            barClass,
            "border-r border-card px-1.5",
            tall && "text-sm font-semibold",
            nobody ? "gap-hatch" : ghost ? "person-ghost" : segment.userId === me.id ? "person-solid" : "person-tint",
          )}
        >
          {nobody ? <span className="hidden @min-[3.5rem]:inline">Nobody</span> : <BarLabel name={name} />}
        </div>
      </TooltipTrigger>
      <TooltipContent className="block">
        <p className="font-semibold">{nobody ? "Nobody is on call" : name}</p>
        <p>{span(segment.start, segment.end, zone)}</p>
        <p className="opacity-75">{length(segment.end - segment.start)}{ghost && ", covered by something above"}</p>
      </TooltipContent>
    </Tooltip>
  );
}

function FinalTrack({ view, range, segments, onDrag, renderShift }: {
  view: View;
  range: Interval;
  segments: Segment[];
  onDrag?: (range: Interval) => void;
  renderShift?: (shift: Segment, close: () => void) => React.ReactNode;
}) {
  const { zone } = useDisplayZone();
  const track = useRef<HTMLDivElement>(null);
  const pressed = useRef<number | null>(null);
  const [dragged, setDragged] = useState<Interval | null>(null);
  const [selected, setSelected] = useState<Segment | null>(null);

  const timeAt = (clientX: number) => {
    const box = track.current!.getBoundingClientRect();
    const share = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
    return range.start + share * (range.end - range.start);
  };
  const between = (a: number, b: number): Interval => {
    const snapped = [a, b].map((x) => snap(timeAt(x), zone, snapMinutes[view]));
    return { start: Math.min(...snapped), end: Math.max(...snapped) };
  };
  const stop = () => {
    pressed.current = null;
    setDragged(null);
  };
  const selectedPlace = selected && place(selected, range);

  return (
    <div className="relative my-2 h-11 @max-2xl:mt-0">
      <div
        ref={track}
        className={cn("absolute inset-0", renderShift && "cursor-pointer", onDrag && "touch-manipulation select-none")}
        // Only a mouse drags out an override. On a touch screen the same gesture scrolls.
        onPointerDown={(event) => {
          if (!onDrag || event.pointerType !== "mouse" || event.button !== 0) return;
          pressed.current = event.clientX;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (pressed.current === null) return;
          if (dragged || Math.abs(event.clientX - pressed.current) > 5) setDragged(between(pressed.current, event.clientX));
        }}
        onPointerUp={() => {
          if (dragged && dragged.end > dragged.start) onDrag?.(dragged);
        }}
        onPointerCancel={stop}
        onClick={(event) => {
          const t = timeAt(event.clientX);
          if (!dragged && renderShift) setSelected(segments.find((s) => s.start <= t && t < s.end) ?? null);
          stop();
        }}
      >
        {segments.map((segment) => <Bar key={segment.start} segment={segment} range={range} tall />)}
        {dragged && dragged.end > dragged.start && (
          <div style={placeStyle(place(dragged, range) ?? { left: 0, width: 0 })} className="pointer-events-none absolute -inset-y-1 z-20 rounded-md border-2 border-primary bg-primary/15">
            <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 rounded-md bg-foreground px-2 py-1 text-xs whitespace-nowrap text-background">
              {span(dragged.start, dragged.end, zone)}
            </span>
          </div>
        )}
      </div>
      {/* Beside the track and not in it, or presses inside the popover would count as drags. */}
      <Popover open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        {selectedPlace && <PopoverAnchor style={placeStyle(selectedPlace)} className="pointer-events-none absolute inset-y-0 z-10 rounded-[3px] ring-2 ring-ring" />}
        <PopoverContent className="w-80">{selected && renderShift?.(selected, () => setSelected(null))}</PopoverContent>
      </Popover>
    </div>
  );
}
