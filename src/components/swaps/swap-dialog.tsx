"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { DialogForm, FormDialog } from "@/components/dialog-form";
import { Field, fieldErrors } from "@/components/field";
import { PersonPicker } from "@/components/person-picker";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { request } from "@/lib/api";
import { useSchedules, useSession, useTeams, useUsers } from "@/lib/directory";
import { useNow } from "@/lib/now";
import { firstName } from "@/lib/people";
import { optional, queries } from "@/lib/queries";
import { DAY, fromLocalInput, iso, length, span, startOfDay, toLocalInput, zoneCity } from "@/lib/time";
import type { PersonalShift, Span, Swap } from "@/lib/types";
import { useDisplayZone } from "@/lib/zone";

/** The shift to give away, or nothing yet if it is to be chosen in the form. */
export interface SwapDraft {
  scheduleId?: string;
  start?: number;
  end?: number;
}

/** Asks a teammate to take a shift. Nothing changes until they agree. */
export function SwapDialog({ draft, onClose }: { draft: SwapDraft | null; onClose: () => void }) {
  return (
    <FormDialog open={draft !== null} onClose={onClose}>
      <SwapForm draft={draft!} onClose={onClose} />
    </FormDialog>
  );
}

const keyOf = (shift: PersonalShift) => `${shift.scheduleId} ${shift.start}`;
const nothing = "nothing";

/** Someone's shifts that have yet to start, over the next three months. */
function useUpcomingShifts(userId: string | undefined): { shifts?: PersonalShift[]; error: Error | null } {
  const { zone } = useDisplayZone();
  const now = useNow(60_000);
  const from = startOfDay(now, zone);
  const { data, error } = useQuery({ ...optional(queries.shifts(userId ?? "", { from: iso(from), to: iso(from + 90 * DAY) })), enabled: !!userId });
  return { shifts: data?.filter((shift) => Date.parse(shift.start) > now), error };
}

function SwapForm({ draft, onClose }: { draft: SwapDraft; onClose: () => void }) {
  const client = useQueryClient();
  const { zone } = useDisplayZone();
  const { user: me } = useSession();
  const schedules = useSchedules();
  const users = useUsers();
  const { shifts: mine, error: unavailable } = useUpcomingShifts(me.id);

  const [scheduleId, setScheduleId] = useState(draft.scheduleId);
  const [start, setStart] = useState(draft.start ? toLocalInput(draft.start, zone) : "");
  const [end, setEnd] = useState(draft.end ? toLocalInput(draft.end, zone) : "");
  const [teammateId, setTeammateId] = useState<string>();
  const [takeKey, setTakeKey] = useState(nothing);
  const [message, setMessage] = useState("");

  const schedule = schedules.get(scheduleId ?? "");
  const team = useTeams().get(schedule?.teamId ?? "");
  const from = fromLocalInput(start, zone);
  const to = fromLocalInput(end, zone);
  const theirs = useUpcomingShifts(teammateId).shifts?.filter((shift) => shift.scheduleId === scheduleId);
  const take = theirs?.find((shift) => keyOf(shift) === takeKey);
  const teammates = [...new Set([...(schedule?.layers.flatMap((l) => l.members) ?? []), ...(team?.members.map((m) => m.userId) ?? [])])];
  const teammate = firstName(users.get(teammateId ?? "")?.name ?? "Your teammate");

  const ask = useMutation({
    mutationFn: () =>
      request<Swap>("POST", "/swaps", {
        scheduleId,
        teammateId: teammateId ?? "",
        give: { start: iso(from ?? 0), end: iso(to ?? 0) } satisfies Span,
        take: take ? ({ start: take.start, end: take.end } satisfies Span) : null,
        message,
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["swaps"] });
      toast.success(`${teammate} has been asked. You stay on call until they agree.`);
      onClose();
    },
  });
  const errors = fieldErrors(ask.error);
  const chosen = mine?.find((shift) => shift.scheduleId === scheduleId && from !== null && to !== null && Date.parse(shift.start) <= from && Date.parse(shift.end) >= to);

  return (
    <DialogForm
      title="Ask someone to take a shift"
      description="The schedule changes only once they agree."
      submit="Send request"
      pending={ask.isPending}
      disabled={!scheduleId}
      onSubmit={() => ask.mutate()}
      onCancel={onClose}
    >
      <Field label="Your shift" error={errors.scheduleId ?? unavailable?.message} hint={mine?.length === 0 ? "You have no shifts in the next three months." : undefined}>
        {(control) => (
          <Select
            value={chosen ? keyOf(chosen) : ""}
            onValueChange={(key) => {
              const shift = mine?.find((s) => keyOf(s) === key);
              if (!shift) return;
              if (shift.scheduleId !== scheduleId) setTeammateId(undefined);
              setScheduleId(shift.scheduleId);
              setStart(toLocalInput(shift.start, zone));
              setEnd(toLocalInput(shift.end, zone));
              setTakeKey(nothing);
            }}
          >
            <SelectTrigger {...control} className="w-full"><SelectValue placeholder="Choose one of your shifts" /></SelectTrigger>
            <SelectContent>
              {mine?.map((shift) => (
                <SelectItem key={keyOf(shift)} value={keyOf(shift)}>
                  {schedules.get(shift.scheduleId)?.name}: {span(shift.start, shift.end, zone)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Field>
      {scheduleId && (
        <>
          <div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="From" error={errors.give}>
                {(control) => <Input {...control} type="datetime-local" required value={start} onChange={(e) => setStart(e.target.value)} />}
              </Field>
              <Field label="Until">
                {(control) => <Input {...control} type="datetime-local" required value={end} onChange={(e) => setEnd(e.target.value)} />}
              </Field>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {zoneCity(zone)} time{from !== null && to !== null && to > from && `, for ${length(to - from)}`}. Shorten it to give away part of the shift.
            </p>
          </div>
          <Field label="Who are you asking?" error={errors.teammateId}>
            {(control) => (
              <PersonPicker
                {...control}
                invalid={control["aria-invalid"]}
                className="w-full"
                value={teammateId}
                onChange={(id) => {
                  setTeammateId(id);
                  setTakeKey(nothing);
                }}
                first={teammates}
                exclude={[me.id]}
              />
            )}
          </Field>
          {teammateId && (
            <Field label="In return you take" error={errors.take}>
              {(control) => (
                <Select value={takeKey} onValueChange={setTakeKey}>
                  <SelectTrigger {...control} className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={nothing}>Nothing, just cover for me</SelectItem>
                    {theirs?.map((shift) => (
                      <SelectItem key={keyOf(shift)} value={keyOf(shift)}>{span(shift.start, shift.end, zone)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </Field>
          )}
          <Field label="Message (optional)" error={errors.message}>
            {(control) => <Textarea {...control} rows={2} value={message} onChange={(e) => setMessage(e.target.value)} />}
          </Field>
        </>
      )}
    </DialogForm>
  );
}
