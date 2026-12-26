"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ellipsis, Plus, Signpost, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Combobox } from "@/components/combobox";
import { ConfirmDialog, type Confirmation } from "@/components/confirm";
import { CopyButton } from "@/components/copy-button";
import { DialogForm, FormDialog } from "@/components/dialog-form";
import { Field, fieldErrors } from "@/components/field";
import { IdentifierInput } from "@/components/identifier-input";
import { Panel, Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useTransientState } from "@/hooks/use-transient-state";
import { request } from "@/lib/api";
import { useSchedules, useSession, useTeams } from "@/lib/directory";
import { optional, queries } from "@/lib/queries";
import type { Schedule } from "@/lib/types";
import { cn } from "@/lib/utils";

import { useScheduleOptions } from "./use-schedule-options";

/** What links and other tools can call a schedule. This is where its aliases are pointed to another one. */
export function Identifiers({ schedule }: { schedule: Schedule }) {
  const { canConfigure } = useSession();
  const refresh = useRefresh();
  const [adding, setAdding] = useTransientState(false);
  const [moving, setMoving] = useTransientState<string | null>(null);
  const [confirmation, setConfirmation] = useTransientState<Confirmation | null>(null);
  const { identifier, aliases } = schedule;
  const editable = canConfigure(schedule.teamId);

  const remove = (alias: string) =>
    setConfirmation({
      title: `Remove ${alias}?`,
      description: "Whatever still uses it will find no schedule. If the work has moved, point it to another schedule instead.",
      action: "Remove alias",
      run: async () => {
        await request("DELETE", `/aliases/${alias}`);
        await refresh();
        toast.success(`${alias} is removed`);
      },
    });

  return (
    <Section title="Identifiers" actions={editable && <Button variant="outline" className="bg-card" onClick={() => setAdding(true)}><Plus /> Add alias</Button>}>
      <Panel>
        <ul className="divide-y">
          {[identifier, ...aliases].map((name) => (
            <li key={name} className="flex min-h-11 items-center gap-1 py-1.5 pr-2 pl-4 text-sm">
              <span className={cn("min-w-0 flex-1 wrap-anywhere", name === identifier && "font-semibold")}>{name}</span>
              <CopyButton text={name} label={`Copy ${name}`} variant="ghost" size="icon-sm" />
              {editable && name !== identifier && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Change ${name}`}><Ellipsis /></Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-60">
                    <DropdownMenuItem onSelect={() => setMoving(name)}><Signpost /> Point to another schedule…</DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onSelect={() => remove(name)}><Trash2 /> Remove alias</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </li>
          ))}
        </ul>
        <p className="border-t px-4 py-2.5 text-xs wrap-anywhere text-muted-foreground">
          {identifier} always belongs to this schedule. {aliases.length > 0 ? "The others are aliases, which can be pointed to another schedule." : "Aliases can be added, and later pointed to another schedule."}
        </p>
      </Panel>
      <FormDialog open={adding} onClose={() => setAdding(false)}><AddAlias schedule={schedule} onClose={() => setAdding(false)} /></FormDialog>
      <FormDialog open={moving !== null} onClose={() => setMoving(null)}><PointAlias alias={moving ?? ""} from={schedule} onClose={() => setMoving(null)} /></FormDialog>
      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
    </Section>
  );
}

function useRefresh() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: ["schedules"] });
}

function AddAlias({ schedule, onClose }: { schedule: Schedule; onClose: () => void }) {
  const refresh = useRefresh();
  const [alias, setAlias] = useState("");
  const add = useMutation({
    mutationFn: () => request("POST", `/schedules/${schedule.id}/aliases`, { alias }),
    onSuccess: async () => {
      await refresh();
      onClose();
    },
  });
  return (
    <DialogForm
      title="Add an alias"
      description={`It will point to ${schedule.name}. If another schedule has it already, point it here from that schedule's page instead.`}
      submit="Add alias"
      pending={add.isPending}
      onSubmit={() => add.mutate()}
      onCancel={onClose}
    >
      <Field label="Alias" hint="Letters, digits and underscores" error={fieldErrors(add.error).alias}>
        {(control) => <IdentifierInput {...control} autoFocus value={alias} onChange={setAlias} />}
      </Field>
    </DialogForm>
  );
}

function PointAlias({ alias, from, onClose }: { alias: string; from: Schedule; onClose: () => void }) {
  const refresh = useRefresh();
  const teams = useTeams();
  const options = useScheduleOptions().filter((option) => option.value !== from.id);
  const [chosen, setChosen] = useState("");
  const to = useSchedules().get(chosen);
  const { data: policies = [] } = useQuery(optional(queries.policies));
  const paging = policies.filter((policy) => policy.steps.some((step) => step.targets.some(({ type, id }) => type === "identifier" && id === alias))).map(({ name }) => name);
  const point = useMutation({
    mutationFn: () => request<Schedule>("PUT", `/aliases/${alias}`, { scheduleId: chosen }),
    onSuccess: async ({ name }) => {
      await refresh();
      toast.success(`${alias} now points to ${name}`);
      onClose();
    },
  });
  return (
    <DialogForm
      title={`Point ${alias} to another schedule`}
      description={`It points to ${from.name} now.`}
      submit="Point it there"
      pending={point.isPending}
      disabled={!to}
      onSubmit={() => point.mutate()}
      onCancel={onClose}
    >
      <Field label="Schedule" hint={options.length === 0 && "There is no other schedule yet."}>
        {({ id }) => <Combobox id={id} className="w-full" groups={[{ options }]} value={chosen} onChange={setChosen} placeholder="Choose a schedule" search="Search schedules" />}
      </Field>
      {to && (
        <div className="grid gap-2 text-sm">
          {paging.length > 0 && (
            <p>The {new Intl.ListFormat("en").format(paging)} {paging.length === 1 ? "policy" : "policies"} will page whoever is on call for {to.name}, even about incidents already open.</p>
          )}
          {to.teamId !== from.teamId && <p>After this, only the {teams.get(to.teamId)?.name} team and admins can change the alias.</p>}
        </div>
      )}
    </DialogForm>
  );
}
