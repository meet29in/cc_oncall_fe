"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { DialogForm, FormDialog } from "@/components/dialog-form";
import { Field, fieldErrors } from "@/components/field";
import { Person } from "@/components/person";
import { PersonPicker } from "@/components/person-picker";
import { toSegments } from "@/components/timeline/geometry";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { handoffs } from "@/engine/resolve";
import { request } from "@/lib/api";
import { useSchedules, useSession, useTeams } from "@/lib/directory";
import { useNow } from "@/lib/now";
import { optional, queries } from "@/lib/queries";
import { fromLocalInput, iso, length, toLocalInput, zoneCity } from "@/lib/time";
import type { OverrideReason, ScheduleOverride } from "@/lib/types";
import { useDisplayZone } from "@/lib/zone";

/** What the form starts with. */
export interface OverrideDraft {
  scheduleId: string;
  start: number;
  end: number;
  userId?: string;
  reason?: OverrideReason;
}

export const reasons: Record<OverrideReason, string> = {
  vacation: "Vacation",
  sick: "Sick",
  partial_shift: "Part of a shift",
  holiday: "Public holiday",
  swap: "Shift swap",
  other: "Something else",
};

/** Puts someone on call for a while, without touching the rotation. */
export function OverrideDialog({ draft, onClose }: { draft: OverrideDraft | null; onClose: () => void }) {
  return (
    <FormDialog open={draft !== null} onClose={onClose}>
      <OverrideForm draft={draft!} onClose={onClose} />
    </FormDialog>
  );
}

function OverrideForm({ draft, onClose }: { draft: OverrideDraft; onClose: () => void }) {
  const client = useQueryClient();
  const { zone } = useDisplayZone();
  const { user: me } = useSession();
  const schedule = useSchedules().get(draft.scheduleId);
  const team = useTeams().get(schedule?.teamId ?? "");
  const now = useNow(60_000);

  const [userId, setUserId] = useState(draft.userId);
  const [start, setStart] = useState(toLocalInput(draft.start, zone));
  const [end, setEnd] = useState(toLocalInput(draft.end, zone));
  const [reason, setReason] = useState<OverrideReason>(draft.reason ?? "partial_shift");
  const [note, setNote] = useState("");
  const from = fromLocalInput(start, zone);
  const to = fromLocalInput(end, zone);

  const save = useMutation({
    mutationFn: () =>
      request<ScheduleOverride>("POST", `/schedules/${draft.scheduleId}/overrides`, {
        userId: userId ?? "",
        start: from === null ? iso(0) : iso(from),
        end: to === null ? iso(0) : iso(to),
        reason,
        note,
      }),
    onSuccess: () => {
      for (const key of ["schedules", "oncall", "users"]) void client.invalidateQueries({ queryKey: [key] });
      toast.success("Override added");
      onClose();
    },
  });
  const errors = fieldErrors(save.error);
  const inRotation = [...new Set(schedule?.layers.flatMap((layer) => layer.members))];
  const inTeam = team?.members.map((m) => m.userId) ?? [];

  return (
    <DialogForm
      title={`Override ${schedule?.name}`}
      description="The rotation carries on underneath, so nobody else’s turn moves."
      submit="Add override"
      pending={save.isPending}
      onSubmit={() => save.mutate()}
      onCancel={onClose}
    >
      <Field label="Who will be on call" error={errors.userId}>
        {(control) => (
          <PersonPicker
            {...control}
            invalid={control["aria-invalid"]}
            className="w-full"
            value={userId}
            onChange={setUserId}
            first={[me.id, ...new Set([...inRotation, ...inTeam])]}
            heading="You and this team"
          />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="From" error={errors.start}>
          {(control) => <Input {...control} type="datetime-local" required value={start} onChange={(e) => setStart(e.target.value)} />}
        </Field>
        <Field label="Until" error={errors.end}>
          {(control) => <Input {...control} type="datetime-local" required value={end} onChange={(e) => setEnd(e.target.value)} />}
        </Field>
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">
        {zoneCity(zone)} time
        {from !== null && to !== null && to > from && `, for ${length(to - from)}`}
        {from !== null && from < now && ". It takes effect now, since past hours cannot be changed"}.
      </p>
      {from !== null && to !== null && to > from && to - from <= 366 * 86_400_000 && (
        <TakesOverFrom scheduleId={draft.scheduleId} start={Math.max(from, now)} end={to} />
      )}
      <Field label="Reason" error={errors.reason}>
        {(control) => (
          <Select value={reason} onValueChange={(value) => setReason(value as OverrideReason)}>
            <SelectTrigger {...control} className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(["vacation", "sick", "partial_shift", "holiday", "other"] as const).map((value) => (
                <SelectItem key={value} value={value}>{reasons[value]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Field>
      <Field label="Note (optional)">
        {(control) => <Textarea {...control} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />}
      </Field>
    </DialogForm>
  );
}

function TakesOverFrom({ scheduleId, start, end }: { scheduleId: string; start: number; end: number }) {
  const { data } = useQuery({ ...optional(queries.timeline(scheduleId, { from: iso(start), to: iso(end) })), enabled: end > start });
  if (!data) return null;
  const covered = new Map<string | null, number>();
  for (const s of handoffs(toSegments(data.final))) covered.set(s.userId, (covered.get(s.userId) ?? 0) + s.end - s.start);
  return (
    <div className="rounded-lg bg-muted px-3 py-2 text-sm">
      <p className="mb-1 text-xs text-muted-foreground">Takes over from</p>
      <ul className="grid gap-1">
        {[...covered].map(([userId, ms]) => (
          <li key={userId} className="flex justify-between gap-3">
            {userId === null ? <span className="font-semibold text-alarm">Nobody, this was a gap</span> : <Person id={userId} />}
            <span className="shrink-0 text-muted-foreground">{length(ms)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
