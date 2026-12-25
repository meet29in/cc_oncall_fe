"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarPlus } from "lucide-react";
import Link from "next/link";

import { Empty, Panel, Section } from "@/components/section";
import type { SwapDraft } from "@/components/swaps/swap-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { twoMonthsFrom } from "@/lib/board";
import { useSchedules, useSession } from "@/lib/directory";
import { useNow } from "@/lib/now";
import { queries } from "@/lib/queries";
import { relative, span } from "@/lib/time";
import { useDisplayZone } from "@/lib/zone";

export function MyShifts({ onSwap }: { onSwap: (draft: SwapDraft) => void }) {
  const { user } = useSession();
  const { zone } = useDisplayZone();
  const now = useNow(60_000);
  const schedules = useSchedules();
  const { data } = useQuery(queries.shifts(user.id, twoMonthsFrom(now, zone)));
  const upcoming = data?.filter((shift) => Date.parse(shift.start) > now).slice(0, 5);
  return (
    <Section
      title="Your next shifts"
      actions={<Button variant="ghost" size="sm" asChild><Link href="/settings#calendar"><CalendarPlus /> Add to calendar</Link></Button>}
    >
      <Panel>
        {!upcoming && <Skeleton className="h-60 w-full" />}
        {upcoming?.length === 0 && <Empty title="No shifts coming up">You have none in the next two months.</Empty>}
        <ul className="divide-y">
          {upcoming?.map((shift) => {
            const [start, end] = [Date.parse(shift.start), Date.parse(shift.end)];
            return (
              <li key={shift.scheduleId + shift.start} className="flex items-center gap-2 py-2.5 pr-2.5 pl-4">
                <div className="min-w-0 flex-1 text-sm">
                  <p>{span(start, end, zone)}</p>
                  <p className="truncate text-muted-foreground">
                    <Link href={`/schedules/${shift.scheduleId}`} className="link">{schedules.get(shift.scheduleId)?.name}</Link>, {relative(start, now)}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => onSwap({ scheduleId: shift.scheduleId, start, end })}>
                  Swap<span className="sr-only"> {span(start, end, zone)}</span>
                </Button>
              </li>
            );
          })}
        </ul>
      </Panel>
    </Section>
  );
}
