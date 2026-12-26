"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Plus, RotateCcw, Signpost, Trash2, UserRoundPlus, Users, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Combobox, type Option } from "@/components/combobox";
import { ConfirmDialog, type Confirmation } from "@/components/confirm";
import { Field, fieldErrors } from "@/components/field";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { Avatar, Person } from "@/components/person";
import { MoveButtons, moved } from "@/components/reorder";
import { useScheduleOptions } from "@/components/schedules/use-schedule-options";
import { Empty, Panel, Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTransientState } from "@/hooks/use-transient-state";
import { request } from "@/lib/api";
import { canBePaged, useSchedules, useSession, useTeams, useUsers } from "@/lib/directory";
import { firstName } from "@/lib/people";
import { queries } from "@/lib/queries";
import { MINUTE, length } from "@/lib/time";
import type { EscalationPolicy, EscalationStep, Target, TargetType, Team } from "@/lib/types";
import { cn, newKey } from "@/lib/utils";

import { walk } from "./chain";
import { TargetName } from "./target";
import { useReach } from "./use-reach";

interface DraftStep extends EscalationStep {
  key: string;
}

type Draft = Pick<EscalationPolicy, "teamId" | "name" | "description" | "repeatCount"> & { steps: DraftStep[] };

const newStep = (): DraftStep => ({ key: newKey(), targets: [], waitMinutes: 5 });

/** Shows a policy to anyone, and edits it for those who may. Without an id it makes a new one. */
export function PolicyBuilderPage({ id }: { id?: string }) {
  const { data: policies } = useQuery(queries.policies);
  const { teams: own, canConfigure } = useSession();
  const team = [...Object.keys(own), ...useTeams().keys()].find(canConfigure);
  // A finished edit gets a new number, so that coming back to this page starts afresh.
  const [edition, setEdition] = useState(0);

  if (id && !policies) return <PageSkeleton />;
  const policy = policies?.find((p) => p.id === id);
  if (id ? !policy : !team) {
    return (
      <Empty title={id ? "This policy is not here" : "You cannot add policies"} action={<Button asChild><Link href="/escalation-policies">All policies</Link></Button>}>
        {id ? "It may have been deleted, or the link may be wrong." : "Only members of a team can add policies for it."}
      </Empty>
    );
  }
  if (policy && !canConfigure(policy.teamId)) {
    return (
      <>
        <PageHeader title={policy.name}>{policy.description}</PageHeader>
        <div className="max-w-xl"><IfNow steps={policy.steps} repeatCount={policy.repeatCount} /></div>
      </>
    );
  }
  return <Builder key={edition} latest={policy} team={team!} onDone={() => setEdition(edition + 1)} />;
}

function Builder({ latest, team, onDone }: { latest?: EscalationPolicy; team: string; onDone: () => void }) {
  const router = useRouter();
  const client = useQueryClient();
  const teams = useTeams();
  const { canConfigure } = useSession();
  // Someone else may save while this is open. Keep working from the version it started with.
  const [saved] = useState(latest);
  const [start] = useState<Draft>(() =>
    saved
      ? { teamId: saved.teamId, name: saved.name, description: saved.description, repeatCount: saved.repeatCount, steps: saved.steps.map((s) => ({ ...s, key: newKey() })) }
      : { teamId: team, name: "", description: "", repeatCount: 1, steps: [newStep()] },
  );
  const [draft, setDraft] = useState(start);
  const [confirmation, setConfirmation] = useTransientState<Confirmation | null>(null);
  const change = (next: Partial<Draft>) => setDraft((d) => ({ ...d, ...next }));
  const changeStep = (i: number, next: Partial<DraftStep>) => change({ steps: draft.steps.with(i, { ...draft.steps[i], ...next }) });

  const finish = async (message: string) => {
    await client.invalidateQueries({ queryKey: ["escalation-policies"] });
    toast.success(message);
    router.push("/escalation-policies");
    onDone();
  };
  const save = useMutation({
    mutationFn: () => {
      const body = { ...draft, steps: draft.steps.map(({ targets, waitMinutes }) => ({ targets, waitMinutes })), version: saved?.version ?? 0 };
      return saved ? request("PUT", `/escalation-policies/${saved.id}`, body) : request("POST", "/escalation-policies", body);
    },
    onSuccess: () => finish(`${draft.name} is saved. Incidents already open keep the policy they started with.`),
  });
  const errors = fieldErrors(save.error);
  const count = draft.steps.length;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <PageHeader
        title={saved ? `Edit ${saved.name}` : "New escalation policy"}
        actions={
          <>
            {saved && (
              <Button
                type="button" size="lg" variant="ghost"
                onClick={() =>
                  setConfirmation({
                    title: `Delete ${saved.name}?`, action: "Delete policy", description: "Open incidents that use it carry on as before.",
                    run: async () => {
                      await request("DELETE", `/escalation-policies/${saved.id}`);
                      await finish(`${saved.name} is deleted`);
                    },
                  })
                }
              >
                <Trash2 /> Delete
              </Button>
            )}
            <Button size="lg" variant="outline" asChild><Link href="/escalation-policies" onClick={onDone}>Cancel</Link></Button>
            <Button size="lg" type="submit" disabled={save.isPending || (!!saved && draft === start)}>{save.isPending ? "Saving…" : "Save policy"}</Button>
          </>
        }
      />
      {latest && saved && latest.version !== saved.version && (
        <div role="alert" className="mb-5 flex flex-wrap items-center gap-3 rounded-lg bg-caution-soft px-4 py-3 text-sm text-caution">
          <p className="flex-1 basis-80">Someone else has changed this policy since you started. To save your changes, start again from the new version.</p>
          <Button type="button" variant="outline" onClick={onDone}>Start again</Button>
        </div>
      )}

      <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="grid min-w-0 gap-8">
          <Panel className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_14rem]">
            <Field label="Name" error={errors.name}>{(control) => <Input {...control} autoFocus={!saved} value={draft.name} onChange={(e) => change({ name: e.target.value })} />}</Field>
            <Field label="Team" error={errors.teamId}>
              {(control) => (
                <Select value={draft.teamId} onValueChange={(teamId) => change({ teamId })}>
                  <SelectTrigger {...control} className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{[...teams.values()].filter((t) => canConfigure(t.id)).map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                </Select>
              )}
            </Field>
            <Field label="When to use it (optional)" className="sm:col-span-2">{(control) => <Input {...control} value={draft.description} onChange={(e) => change({ description: e.target.value })} />}</Field>
          </Panel>

          <Section title="Steps" note="Each one runs only if nobody has answered yet">
            {errors.steps && <p role="alert" className="mb-2 text-sm text-alarm">{errors.steps}</p>}
            <ol>
              {draft.steps.map((step, i) => (
                <li key={step.key}>
                  <Panel className={cn("flex gap-3 p-4", errors[`steps.${i}.targets`] && "border-alarm")}>
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"><span className="sr-only">Step </span>{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="mb-2 text-sm text-muted-foreground">Page</p>
                      <ul className="grid gap-1.5">
                        {step.targets.map((target) => (
                          <li key={target.type + target.id} className="flex items-center justify-between gap-2 rounded-lg border py-1 pr-1 pl-3 text-sm">
                            <TargetName target={target} />
                            <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove from this step" onClick={() => changeStep(i, { targets: step.targets.filter((t) => t !== target) })}><X /></Button>
                          </li>
                        ))}
                      </ul>
                      <TargetPicker exclude={step.targets} invalid={!!errors[`steps.${i}.targets`]} onAdd={(target) => changeStep(i, { targets: [...step.targets, target] })} />
                      {errors[`steps.${i}.targets`] && <p role="alert" className="mt-1.5 text-xs text-alarm">{errors[`steps.${i}.targets`]}</p>}
                    </div>
                    <div className="flex shrink-0 flex-col items-end">
                      <MoveButtons what={`step ${i + 1}`} index={i} count={count} onMove={(to) => change({ steps: moved(draft.steps, i, to) })} />
                      <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove step ${i + 1}`} disabled={count === 1} onClick={() => change({ steps: draft.steps.toSpliced(i, 1) })}><Trash2 /></Button>
                    </div>
                  </Panel>
                  <div className="ml-7 border-l-2 border-border py-3 pl-6">
                    <label className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      <Clock className="size-4" aria-hidden /> wait
                      <Input
                        type="number" min={1} max={1440} className="w-20 bg-card text-foreground" aria-label={`Minutes to wait after step ${i + 1}`} aria-invalid={!!errors[`steps.${i}.waitMinutes`]}
                        value={step.waitMinutes || ""} onChange={(e) => changeStep(i, { waitMinutes: Number(e.target.value) })}
                      />
                      {step.waitMinutes === 1 ? "minute" : "minutes"}{i === count - 1 && (draft.repeatCount > 0 ? ", then start again" : ", then give up")}
                    </label>
                    {errors[`steps.${i}.waitMinutes`] && <p role="alert" className="mt-1.5 text-xs text-alarm">{errors[`steps.${i}.waitMinutes`]}</p>}
                  </div>
                </li>
              ))}
            </ol>
            <Button type="button" variant="outline" size="lg" className="bg-card" onClick={() => change({ steps: [...draft.steps, newStep()] })}><Plus /> Add step</Button>
          </Section>

          <Panel className="p-4">
            <label className="flex flex-wrap items-center gap-2 text-sm">
              <RotateCcw className="size-4 text-muted-foreground" aria-hidden /> If nobody has answered by the end, repeat it all
              <Input
                type="number" min={0} max={20} className="w-20" aria-label="Times to repeat" aria-invalid={!!errors.repeatCount}
                value={Number.isNaN(draft.repeatCount) ? "" : draft.repeatCount} onChange={(e) => change({ repeatCount: e.target.valueAsNumber })}
              />
              {draft.repeatCount === 1 ? "time" : "times"}
            </label>
            {errors.repeatCount && <p role="alert" className="mt-1.5 text-xs text-alarm">{errors.repeatCount}</p>}
          </Panel>
        </div>
        <div className="xl:sticky xl:top-6"><IfNow steps={draft.steps} repeatCount={draft.repeatCount || 0} /></div>
      </div>
      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
    </form>
  );
}

function TargetPicker({ exclude, invalid, onAdd }: { exclude: Target[]; invalid: boolean; onAdd: (target: Target) => void }) {
  const schedules = useSchedules();
  const users = useUsers();
  const teams = useTeams();
  const teamSize = (team: Team) => {
    const size = team.members.filter((m) => canBePaged(users.get(m.userId))).length;
    return size === 1 ? "1 person" : `${size} people`;
  };
  const quiet = "size-4 text-muted-foreground";
  const everything: { heading: string; type: TargetType; options: Option[] }[] = [
    { heading: "Whoever is on call for", type: "schedule", options: useScheduleOptions() },
    {
      heading: "Whoever an alias points to", type: "identifier",
      options: [...schedules.values()].flatMap(({ name, aliases }) => aliases.map((alias) => ({ value: alias, label: alias, hint: `now ${name}`, icon: <Signpost className={quiet} /> }))),
    },
    { heading: "One person", type: "user", options: [...users.values()].filter(canBePaged).map((user) => ({ value: user.id, label: user.name, icon: <Avatar user={user} size="sm" /> })) },
    { heading: "Everyone in a team", type: "team", options: [...teams.values()].map((team) => ({ value: team.id, label: team.name, hint: teamSize(team), icon: <Users className={quiet} /> })) },
  ];
  return (
    <Combobox
      search="Search schedules, people and teams"
      onChange={(value) => {
        const [type, id] = value.split(":");
        onAdd({ type: type as TargetType, id });
      }}
      groups={everything.map(({ heading, type, options }) => ({
        heading,
        options: options.filter(({ value }) => !exclude.some((t) => t.type === type && t.id === value)).map((option) => ({ ...option, value: `${type}:${option.value}` })),
      }))}
    >
      <Button type="button" variant="outline" className="mt-2" aria-invalid={invalid}><UserRoundPlus /> {exclude.length > 0 ? "Also page" : "Choose who to page"}</Button>
    </Combobox>
  );
}

/** Plays the policy through as if an incident had just begun. */
function IfNow({ steps, repeatCount }: { steps: EscalationStep[]; repeatCount: number }) {
  const peopleOf = useReach();
  const users = useUsers();
  if (!peopleOf) return <PageSkeleton />;
  const ready = steps.filter((step) => step.targets.length > 0);
  const { stages, ends } = walk(ready, repeatCount, peopleOf);
  return (
    <Section title="If an incident began now" note="and nobody answered">
      <Panel className="p-4 text-sm">
        {ready.length === 0 && <p className="text-muted-foreground">Choose who the first step pages to see how it would go.</p>}
        <ol className="grid gap-4">
          {stages.map(({ after, step, people, repeated }) => (
            <li key={step} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3">
              <span className="font-semibold">{after === 0 ? "At once" : `After ${length(after * MINUTE)}`}</span>
              <div>
                <ul className="grid gap-1.5">{people.map((id) => <li key={id}><Person id={id} /></li>)}</ul>
                {people.length === 0 && <p className="text-alarm">Nobody is on call, so this step is skipped</p>}
                {repeated.length > 0 && (
                  <p className="mt-1 text-xs text-caution">
                    {repeated.map((id) => firstName(users.get(id)?.name ?? "Someone")).join(" and ")} will have been paged already by an earlier step.
                  </p>
                )}
              </div>
            </li>
          ))}
          {ends > 0 && (
            <li className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 border-t pt-4 text-muted-foreground">
              <span className="font-semibold">After {length(ends * MINUTE)}</span>
              <span>{repeatCount > 0 ? `After ${repeatCount + 1} rounds the paging stops.` : "The paging stops."} The incident stays open until someone takes it.</span>
            </li>
          )}
          {ready.length > 0 && ends === 0 && (
            <li className="border-t pt-4 text-muted-foreground">Nobody can be reached this way. The whole team would be paged instead, so that the incident is not missed.</li>
          )}
        </ol>
      </Panel>
    </Section>
  );
}
