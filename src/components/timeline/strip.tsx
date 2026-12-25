"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Interval, Segment } from "@/engine/types";
import { useUsers } from "@/lib/directory";
import { useNow } from "@/lib/now";
import { firstName, initials, personStyle } from "@/lib/people";
import { length, span } from "@/lib/time";
import { cn } from "@/lib/utils";
import { useDisplayZone } from "@/lib/zone";

import { daysIn, place, placeStyle } from "./geometry";

/** A shift's label, as long as the bar has room for: full name, first name, or initials. */
export function BarLabel({ name }: { name: string }) {
  return (
    <>
      <span className="hidden truncate @min-[8.5rem]:inline">{name}</span>
      <span className="hidden truncate @min-[3.5rem]:inline @min-[8.5rem]:hidden">{firstName(name)}</span>
      <span className="hidden @min-[1.5rem]:inline @min-[3.5rem]:hidden">{initials(name)}</span>
    </>
  );
}

export const barClass = "@container absolute inset-y-0 flex items-center overflow-hidden rounded-[3px] text-xs font-medium whitespace-nowrap outline-offset-1";

/**
 * A row of shifts across a range. Gaps are always hatched red. People in `emphasize`
 * stand out, and everyone does if it is left out.
 */
export function Strip({ segments, range, emphasize, showGaps = true, className }: {
  segments: Segment[];
  range: Interval;
  emphasize?: (userId: string) => boolean;
  showGaps?: boolean;
  className?: string;
}) {
  const users = useUsers();
  const { zone } = useDisplayZone();
  return (
    <div className={cn("relative h-7", className)}>
      {segments.map((segment) => {
        const at = place(segment, range);
        if (!at || (segment.userId === null && !showGaps)) return null;
        const user = segment.userId === null ? undefined : users.get(segment.userId);
        const name = segment.userId === null ? "Nobody" : (user?.name ?? "Someone who has left");
        const solid = segment.userId !== null && (emphasize?.(segment.userId) ?? true);
        return (
          <Tooltip key={segment.start}>
            <TooltipTrigger asChild>
              <div
                style={{ ...placeStyle(at), ...personStyle(user) }}
                className={cn(barClass, "border-r border-card px-1.5", segment.userId === null ? "gap-hatch" : solid ? "person-solid" : "person-tint")}
              >
                {segment.userId !== null && <BarLabel name={name} />}
              </div>
            </TooltipTrigger>
            <TooltipContent className="block">
              <p className="font-semibold">{segment.userId === null ? "Nobody is on call" : name}</p>
              <p>{span(segment.start, segment.end, zone)}</p>
              <p className="opacity-75">{length(segment.end - segment.start)}</p>
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}

/** Lines at each midnight, behind a row of bars. */
export function DayLines({ range }: { range: Interval }) {
  const { zone } = useDisplayZone();
  return daysIn(range, zone).map((day) => {
    const at = place(day, range);
    return at && <div key={day.start} aria-hidden style={{ left: `${at.left}%` }} className="absolute inset-y-0 w-px bg-border" />;
  });
}

/** Where now is, down the full height of whatever it is put in. */
export function NowLine({ range }: { range: Interval }) {
  const now = useNow();
  if (now < range.start || now >= range.end) return null;
  return (
    <div
      aria-hidden
      style={{ left: `${((now - range.start) / (range.end - range.start)) * 100}%` }}
      className="pointer-events-none absolute inset-y-0 z-10 w-0.5 -translate-x-1/2 bg-foreground"
    />
  );
}
