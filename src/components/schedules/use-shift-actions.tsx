"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, Undo2, UserRoundPlus, type LucideIcon } from "lucide-react";
import { toast } from "sonner";

import type { Confirmation } from "@/components/confirm";
import type { SwapDraft } from "@/components/swaps/swap-dialog";
import type { Segment } from "@/engine/types";
import { request } from "@/lib/api";
import { useSession, useUsers } from "@/lib/directory";
import { useNow } from "@/lib/now";
import { firstName } from "@/lib/people";
import { span } from "@/lib/time";
import type { Schedule, ScheduleOverride } from "@/lib/types";
import { useDisplayZone } from "@/lib/zone";

import type { OverrideDraft } from "./override-dialog";

export interface ShiftAction {
  label: string;
  icon: LucideIcon;
  run: () => void;
}

/** What this person can do about a shift. Nobody can do anything about one that is over. */
export function useShiftActions(schedule: Schedule, overrides: ScheduleOverride[], open: {
  override: (draft: OverrideDraft) => void;
  swap: (draft: SwapDraft) => void;
  confirm: (confirmation: Confirmation) => void;
}): (shift: Segment) => ShiftAction[] {
  const client = useQueryClient();
  const { user: me, canRespond, canConfigure } = useSession();
  const users = useUsers();
  const { zone } = useDisplayZone();
  const now = useNow(60_000);

  return (shift) => {
    if (shift.end <= now || !canRespond) return [];
    const left = { scheduleId: schedule.id, start: Math.max(shift.start, now), end: shift.end };
    if (shift.userId === null) return [{ label: "Cover this gap", icon: UserRoundPlus, run: () => open.override({ ...left, reason: "other" }) }];

    const actions: ShiftAction[] = [{ label: "Override", icon: UserRoundPlus, run: () => open.override(left) }];
    if (shift.userId === me.id && shift.start > now) {
      actions.push({ label: "Ask for a swap", icon: ArrowLeftRight, run: () => open.swap(left) });
    }
    for (const o of overrides) {
      const [start, end] = [Date.parse(o.start), Date.parse(o.end)];
      const within = o.userId === shift.userId && start < shift.end && end > shift.start && end > now;
      if (!within || !(o.userId === me.id || o.createdBy === me.id || canConfigure(schedule.teamId))) continue;
      const name = firstName(users.get(o.userId)?.name ?? "someone");
      actions.push({
        label: "Cancel override",
        icon: Undo2,
        run: () =>
          open.confirm({
            title: `Cancel ${name}’s override?`,
            description: `${span(start, end, zone)} goes back to the rotation${start < now ? " from now on" : ""}.`,
            action: "Cancel override",
            run: async () => {
              await request("DELETE", `/overrides/${o.id}`);
              for (const key of ["schedules", "oncall", "users"]) void client.invalidateQueries({ queryKey: [key] });
              toast.success("Override cancelled");
            },
          }),
      });
    }
    return actions;
  };
}
