"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { DialogForm, FormDialog } from "@/components/dialog-form";
import { Field, fieldErrors } from "@/components/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { request } from "@/lib/api";
import { useNow } from "@/lib/now";
import { DAY, fromLocalInput, iso, length, startOfDay, toLocalInput, zoneCity } from "@/lib/time";
import type { TimeOff } from "@/lib/types";
import { useDisplayZone } from "@/lib/zone";

export const kinds: Record<TimeOff["kind"], string> = { vacation: "Vacation", sick: "Sick", other: "Other" };

export function TimeOffDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return <FormDialog open={open} onClose={onClose}><TimeOffForm onClose={onClose} /></FormDialog>;
}

function TimeOffForm({ onClose }: { onClose: () => void }) {
  const client = useQueryClient();
  const { zone } = useDisplayZone();
  const tomorrow = startOfDay(useNow(60_000), zone, 1);
  const [kind, setKind] = useState<TimeOff["kind"]>("vacation");
  const [start, setStart] = useState(toLocalInput(tomorrow, zone));
  const [end, setEnd] = useState(toLocalInput(startOfDay(tomorrow + DAY / 2, zone, 1), zone));
  const [note, setNote] = useState("");
  const [from, to] = [fromLocalInput(start, zone), fromLocalInput(end, zone)];
  const save = useMutation({
    mutationFn: () => request("POST", "/me/time-off", { kind, start: iso(from ?? 0), end: iso(to ?? 0), note }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["me", "time-off"] });
      for (const key of ["oncall", "schedules"]) void client.invalidateQueries({ queryKey: [key] });
      toast.success("Time off added. If you are on call during it, you will see it here.");
      onClose();
    },
  });
  const errors = fieldErrors(save.error);
  return (
    <DialogForm
      title="Add time off" description="This does not change any schedule. It points out the shifts you need cover for."
      submit="Add time off" pending={save.isPending} onSubmit={() => save.mutate()} onCancel={onClose}
    >
      <Field label="Type" error={errors.kind}>
        {(control) => (
          <Select value={kind} onValueChange={(value) => setKind(value as TimeOff["kind"])}>
            <SelectTrigger {...control} className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(kinds).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
          </Select>
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="From" error={errors.start}>{(control) => <Input {...control} type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />}</Field>
        <Field label="Until" error={errors.end}>{(control) => <Input {...control} type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />}</Field>
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">{zoneCity(zone)} time{from !== null && to !== null && to > from && `, for ${length(to - from)}`}</p>
      <Field label="Note (optional)" hint="Your team can see this.">{(control) => <Input {...control} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
    </DialogForm>
  );
}
