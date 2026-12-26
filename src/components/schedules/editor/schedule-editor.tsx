"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarHeart, Clock, Layers, Moon, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Field, fieldErrors } from "@/components/field";
import { IdentifierInput } from "@/components/identifier-input";
import { PageHeader } from "@/components/page-header";
import { moved } from "@/components/reorder";
import { Empty, Panel, Section } from "@/components/section";
import { TimezonePicker } from "@/components/timezone-picker";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { request } from "@/lib/api";
import { useSchedule, useSession, useTeams } from "@/lib/directory";
import { toIdentifier } from "@/lib/identifiers";
import { useNow } from "@/lib/now";
import { iso, startOfDay } from "@/lib/time";
import type { Schedule } from "@/lib/types";
import { newKey } from "@/lib/utils";

import { draftOf, newLayer, toRequest, windowPresets, type Draft, type DraftLayer } from "./draft";
import { LayerCard } from "./layer-card";
import { Preview } from "./preview";

/** Edits a schedule, or makes one if there is no id. */
export function ScheduleEditorPage({ id }: { id?: string }) {
  const { user, teams: own, canConfigure } = useSession();
  const schedule = useSchedule(id ?? "");
  const now = useNow(60_000);
  const team = [...Object.keys(own), ...useTeams().keys()].find(canConfigure);
  // A finished edit gets a new number, so that coming back to this page starts afresh.
  const [edition, setEdition] = useState(0);

  if (id ? !schedule || !canConfigure(schedule.teamId) : !team) {
    return (
      <Empty title={id && !schedule ? "This schedule is not here" : "You cannot edit this"} action={<Button asChild><Link href="/schedules">All schedules</Link></Button>}>
        {id && !schedule ? "It may have been archived, or the link may be wrong." : "Only members of a team can change its schedules."}
      </Empty>
    );
  }
  const blank: Draft = { name: "", identifier: "", description: "", teamId: team ?? "", timezone: user.timezone, layers: [newLayer(user.timezone, now)] };
  return <Editor key={edition} saved={schedule} initial={schedule ? draftOf(schedule) : blank} onDone={() => setEdition(edition + 1)} />;
}

function Editor({ saved: latest, initial, onDone }: { saved?: Schedule; initial: Draft; onDone: () => void }) {
  const router = useRouter();
  const client = useQueryClient();
  const teams = useTeams();
  const { user, canConfigure } = useSession();
  const now = useNow(60_000);

  // Someone else may save while this is open. Keep working from the version it started with.
  const [saved] = useState(latest);
  const [start] = useState(initial);
  const [draft, setDraft] = useState(start);
  const [open, setOpen] = useState(new Set(start.layers.length === 1 ? [start.layers[0].key] : []));
  // A new schedule's identifier follows its name, until someone types one.
  const [following, setFollowing] = useState(!saved);
  const dirty = draft !== start;
  const overtaken = latest && saved && latest.version !== saved.version;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = useMutation({
    mutationFn: () => {
      const body = toRequest(draft, saved?.version ?? 0);
      return saved ? request<Schedule>("PUT", `/schedules/${saved.id}`, body) : request<Schedule>("POST", "/schedules", body);
    },
    onSuccess: async (schedule) => {
      for (const key of ["oncall", "users"]) void client.invalidateQueries({ queryKey: [key] });
      await client.invalidateQueries({ queryKey: ["schedules"] });
      toast.success(`${schedule.name} is saved`);
      router.push(`/schedules/${schedule.id}`);
      onDone();
    },
  });
  const errors = fieldErrors(save.error);

  const change = (next: Partial<Draft>) => setDraft((d) => ({ ...d, ...next }));
  const changeLayer = (key: string, next: Partial<DraftLayer>) =>
    setDraft((d) => ({ ...d, layers: d.layers.map((layer) => (layer.key === key ? { ...layer, ...next } : layer)) }));
  const add = (layer: DraftLayer, at = draft.layers.length) => {
    change({ layers: draft.layers.toSpliced(at, 0, layer) });
    setOpen(new Set([layer.key]));
  };
  const count = draft.layers.length;

  const buttons = (
    <>
      <Button size="lg" variant="outline" asChild>
        <Link href={saved ? `/schedules/${saved.id}` : "/schedules"} onClick={onDone}>Cancel</Link>
      </Button>
      <Button size="lg" type="submit" disabled={save.isPending || (!!saved && !dirty)}>{save.isPending ? "Saving…" : "Save schedule"}</Button>
    </>
  );

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <PageHeader title={saved ? `Edit ${saved.name}` : "New schedule"} actions={buttons} />
      {overtaken && (
        <div role="alert" className="mb-5 flex flex-wrap items-center gap-3 rounded-lg bg-caution-soft px-4 py-3 text-sm text-caution">
          <p className="flex-1 basis-80">Someone else has changed this schedule since you started. To save your changes, start again from the new version.</p>
          <Button type="button" variant="outline" onClick={onDone}>Start again</Button>
        </div>
      )}
      {Object.keys(errors).length > 0 && <p role="alert" className="mb-5 rounded-lg bg-alarm-soft px-4 py-3 text-sm text-alarm">Nothing is saved yet. The fields in red need attention.</p>}

      <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,31rem)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-8">
          <Panel className="grid gap-4 p-4 sm:grid-cols-2">
            <Field label="Name" error={errors.name} className="sm:col-span-2">
              {(control) => (
                <Input
                  {...control}
                  autoFocus={!saved}
                  value={draft.name}
                  onChange={(e) => change({ name: e.target.value, ...(following && { identifier: toIdentifier(e.target.value) }) })}
                />
              )}
            </Field>
            <Field
              label="Identifier"
              error={errors.identifier}
              className="sm:col-span-2"
              hint={saved && draft.identifier && draft.identifier !== saved.identifier
                ? `${saved.identifier} stays as an alias, so whatever uses it goes on working.`
                : "What links and other tools call this schedule. Letters, digits and underscores."}
            >
              {(control) => (
                <IdentifierInput
                  {...control}
                  value={draft.identifier}
                  onChange={(identifier) => {
                    setFollowing(!saved && identifier === "");
                    change({ identifier });
                  }}
                />
              )}
            </Field>
            <Field label="What it covers" className="sm:col-span-2">
              {(control) => <Textarea {...control} rows={2} value={draft.description} onChange={(e) => change({ description: e.target.value })} />}
            </Field>
            <Field label="Team" error={errors.teamId}>
              {(control) => (
                <Select value={draft.teamId} onValueChange={(teamId) => change({ teamId })}>
                  <SelectTrigger {...control} className="w-full"><SelectValue placeholder="Choose a team" /></SelectTrigger>
                  <SelectContent>
                    {[...teams.values()].filter((team) => canConfigure(team.id)).map((team) => <SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
            </Field>
            <Field label="Main timezone" error={errors.timezone}>
              {(control) => (
                <TimezonePicker
                  {...control}
                  invalid={!!errors.timezone}
                  className="w-full"
                  value={draft.timezone}
                  suggestions={[{ zone: user.timezone, note: "Yours" }]}
                  // Layers on the old timezone follow along. Those with their own keep it.
                  onChange={(timezone) => change({ timezone, layers: draft.layers.map((l) => (l.timezone === draft.timezone ? { ...l, timezone } : l)) })}
                />
              )}
            </Field>
          </Panel>

          <Section
            title="Layers"
            note={count > 1 ? "Where two overlap, the higher one wins" : undefined}
            actions={
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button type="button" variant="outline" className="bg-card"><Plus /> Add layer</Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64">
                  <DropdownMenuItem onSelect={() => add(newLayer(draft.timezone, now, { name: `Layer ${count + 1}` }))}><Layers /> Around the clock</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => add(newLayer(draft.timezone, now, { name: windowPresets.business.name, restrictions: windowPresets.business.windows }))}>
                    <Clock /> Business hours
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => add(newLayer(draft.timezone, now, { name: windowPresets.nights.name, restrictions: windowPresets.nights.windows }))}>
                    <Moon /> Nights and weekends
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() =>
                      add(newLayer(draft.timezone, now, {
                        name: "Holiday", shiftLength: 1, handoffTime: "00:00",
                        effectiveFrom: iso(startOfDay(now, draft.timezone, 1)), effectiveUntil: iso(startOfDay(now, draft.timezone, 2)),
                      }))
                    }
                  >
                    <CalendarHeart /> Holiday, with a start and end
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            }
          >
            {errors.layers && <p role="alert" className="mb-2 text-sm text-alarm">{errors.layers}</p>}
            <ol className="grid gap-2.5">
              {draft.layers.map((layer, i) => ({ layer, i })).reverse().map(({ layer, i }) => {
                const prefix = `layers.${i}.`;
                const own = Object.fromEntries(Object.entries(errors).filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k.slice(prefix.length), v]));
                return (
                  <LayerCard
                    key={layer.key}
                    layer={layer}
                    scheduleZone={draft.timezone}
                    teamId={draft.teamId}
                    index={count - 1 - i}
                    count={count}
                    errors={own}
                    open={open.has(layer.key)}
                    onToggle={() => setOpen((keys) => new Set(keys.has(layer.key) ? [...keys].filter((k) => k !== layer.key) : [...keys, layer.key]))}
                    onChange={(next) => changeLayer(layer.key, next)}
                    onMove={(to) => change({ layers: moved(draft.layers, i, count - 1 - to) })}
                    onDuplicate={() => add({ ...layer, id: "", key: newKey(), name: `${layer.name} copy`, effectiveFrom: "" }, i + 1)}
                    onRemove={() => change({ layers: draft.layers.toSpliced(i, 1) })}
                  />
                );
              })}
            </ol>
          </Section>
        </div>
        <div className="min-w-0 xl:sticky xl:top-6"><Preview layers={draft.layers} saved={saved} /></div>
      </div>
      <div className="mt-6 flex justify-end gap-2 xl:hidden">{buttons}</div>
    </form>
  );
}
