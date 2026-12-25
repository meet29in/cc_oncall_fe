"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, Ellipsis, KeyRound, Pencil, Plug, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog, type Confirmation } from "@/components/confirm";
import { DialogForm, FormDialog } from "@/components/dialog-form";
import { Field, fieldErrors } from "@/components/field";
import { AddTeamFirst } from "@/components/home/getting-started";
import { PageHeader } from "@/components/page-header";
import { useReach } from "@/components/policies/use-reach";
import { Empty, Panel, Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useTransientState } from "@/hooks/use-transient-state";
import { request } from "@/lib/api";
import { useSession, useTeams, useUsers } from "@/lib/directory";
import { optional, queries } from "@/lib/queries";
import type { Service } from "@/lib/types";

import { SetupDialog } from "./setup-dialog";

const refreshKey = ["services"];

export function ServicesPage() {
  const { data: services } = useQuery(queries.services);
  const teams = useTeams();
  const { canConfigure } = useSession();
  const [form, setForm] = useTransientState<{ service?: Service } | null>(null);
  const [setupId, setSetupId] = useTransientState<string | null>(null);
  const [confirmation, setConfirmation] = useTransientState<Confirmation | null>(null);
  const add = [...teams.keys()].some(canConfigure) && <Button size="lg" onClick={() => setForm({})}><Plus /> Add service</Button>;
  const byTeam = services && [...teams.values()].map((team) => ({ team, services: services.filter((s) => s.active && s.teamId === team.id) })).filter((g) => g.services.length > 0);

  return (
    <>
      <PageHeader title="Services" actions={add}>What you monitor. Each service has a key for its alerts, and an escalation policy that decides who hears about them.</PageHeader>
      {!byTeam && <Skeleton className="h-96" />}
      {byTeam?.length === 0 && <Panel><Empty title="No services yet" action={add || <AddTeamFirst />}>Add one to get an address your monitoring can send alerts to.</Empty></Panel>}
      <div className="grid gap-8">
        {byTeam?.map(({ team, services }) => (
          <Section key={team.id} title={team.name}>
            <Panel className="divide-y">
              {services.map((service) => (
                <Row key={service.id} service={service} onEdit={() => setForm({ service })} onSetUp={() => setSetupId(service.id)} onConfirm={setConfirmation} />
              ))}
            </Panel>
          </Section>
        ))}
      </div>
      <FormDialog open={form !== null} onClose={() => setForm(null)}><ServiceForm service={form?.service} onClose={() => setForm(null)} /></FormDialog>
      <SetupDialog service={services?.find((s) => s.id === setupId) ?? null} onClose={() => setSetupId(null)} />
      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
    </>
  );
}

function Row({ service, onEdit, onSetUp, onConfirm }: { service: Service; onEdit: () => void; onSetUp: () => void; onConfirm: (confirmation: Confirmation) => void }) {
  const client = useQueryClient();
  const router = useRouter();
  const users = useUsers();
  const peopleOf = useReach();
  const { user, canConfigure } = useSession();
  const { data: policies } = useQuery(queries.policies);
  const { data: open } = useQuery(optional(queries.incidents({ status: "triggered,acknowledged" })));
  const policy = policies?.find((p) => p.id === service.escalationPolicyId);
  const incidents = open?.filter((incident) => incident.serviceId === service.id) ?? [];
  const refresh = () => client.invalidateQueries({ queryKey: refreshKey });

  const test = () => {
    const first = policy && peopleOf ? [...new Set(policy.steps[0].targets.flatMap(peopleOf))].map((id) => users.get(id)?.name).join(" and ") : "";
    onConfirm({
      title: "Send a test alert?",
      description: `It opens a real incident and pages ${first || "whoever is next"}, just as a real alert would. Resolve it when you are done.`,
      action: "Send test alert",
      run: async () => {
        const { results } = await request<{ results: { incidentId: string }[] }>(
          "POST", "/alerts?format=generic",
          { dedupKey: `test ${Date.now()}`, summary: `Test alert for ${service.name}`, severity: "info", source: user.name },
          { "X-Integration-Key": service.integrationKey! },
        );
        router.push(`/incidents/${results[0].incidentId}`);
      },
    });
  };
  const rotate = () =>
    onConfirm({
      title: `Replace the key for ${service.name}?`,
      description: "The old key stops working at once, so alerts are lost until your monitoring has the new one.",
      action: "Replace key",
      run: async () => {
        await request("POST", `/services/${service.id}/rotate-key`);
        await refresh();
        onSetUp();
      },
    });
  const remove = () =>
    onConfirm({
      title: `Delete ${service.name}?`,
      description: "Its key stops working, so its alerts will no longer page anyone. Past incidents stay.",
      action: "Delete service",
      run: async () => {
        await request("DELETE", `/services/${service.id}`);
        await refresh();
        toast.success(`${service.name} is deleted`);
      },
    });

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <div className="min-w-0 flex-1 basis-72">
        <h3 className="font-semibold">{service.name}</h3>
        <p className="text-sm text-muted-foreground">
          {service.description && `${service.description}. `}Follows{" "}
          <Link href={`/escalation-policies/${service.escalationPolicyId}`} className="link text-foreground">{policy?.name ?? "its policy"}</Link>
        </p>
      </div>
      {incidents.length > 0 && (
        <Link href={`/incidents/${incidents[0].id}`} className="text-sm font-semibold text-alarm hover:underline">{incidents.length === 1 ? "1 open incident" : `${incidents.length} open incidents`}</Link>
      )}
      {canConfigure(service.teamId) && service.integrationKey && (
        <div className="flex gap-1.5">
          <Button variant="outline" onClick={onSetUp}><Plug /> Connect<span className="sr-only"> {service.name}</span></Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button size="icon" variant="outline" aria-label={`More for ${service.name}`}><Ellipsis /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onSelect={onEdit}><Pencil /> Edit</DropdownMenuItem>
              <DropdownMenuItem onSelect={test}><BellRing /> Send a test alert</DropdownMenuItem>
              <DropdownMenuItem onSelect={rotate}><KeyRound /> Replace the key</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={remove}><Trash2 /> Delete service</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </div>
  );
}

function ServiceForm({ service, onClose }: { service?: Service; onClose: () => void }) {
  const client = useQueryClient();
  const teams = useTeams();
  const { teams: own, canConfigure } = useSession();
  const { data: policies = [] } = useQuery(queries.policies);
  const [teamId, setTeamId] = useState(service?.teamId ?? [...Object.keys(own), ...teams.keys()].find(canConfigure) ?? "");
  const [name, setName] = useState(service?.name ?? "");
  const [description, setDescription] = useState(service?.description ?? "");
  const [policyId, setPolicyId] = useState(service?.escalationPolicyId ?? "");
  const save = useMutation({
    mutationFn: () => {
      const body = { teamId, name, description, escalationPolicyId: policyId };
      return service ? request("PUT", `/services/${service.id}`, body) : request("POST", "/services", body);
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: refreshKey });
      toast.success(service ? `${name} is saved` : `${name} is added. Connect it to your monitoring next.`);
      onClose();
    },
  });
  const errors = fieldErrors(save.error);
  const ownPolicies = policies.filter((p) => p.teamId === teamId);
  const otherPolicies = policies.filter((p) => p.teamId !== teamId);
  return (
    <DialogForm title={service ? `Edit ${service.name}` : "Add a service"} submit={service ? "Save" : "Add service"} pending={save.isPending} onSubmit={() => save.mutate()} onCancel={onClose}>
      <Field label="Name" error={errors.name}>{(control) => <Input {...control} autoFocus value={name} onChange={(e) => setName(e.target.value)} />}</Field>
      <Field label="What it is (optional)">{(control) => <Input {...control} value={description} onChange={(e) => setDescription(e.target.value)} />}</Field>
      <Field label="Team that owns it" error={errors.teamId}>
        {(control) => (
          <Select value={teamId} onValueChange={setTeamId}>
            <SelectTrigger {...control} className="w-full"><SelectValue placeholder="Choose a team" /></SelectTrigger>
            <SelectContent>{[...teams.values()].filter((t) => canConfigure(t.id)).map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
          </Select>
        )}
      </Field>
      <Field label="Escalation policy" error={errors.escalationPolicyId} hint={policies.length === 0 ? "There are none yet. Add an escalation policy first." : undefined}>
        {(control) => (
          <Select value={policyId} onValueChange={setPolicyId}>
            <SelectTrigger {...control} className="w-full"><SelectValue placeholder="Choose who gets paged" /></SelectTrigger>
            <SelectContent>
              {[{ label: "This team", items: ownPolicies }, { label: "Other teams", items: otherPolicies }].map(({ label, items }) => items.length > 0 && (
                <SelectGroup key={label}><SelectLabel>{label}</SelectLabel>{items.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectGroup>
              ))}
            </SelectContent>
          </Select>
        )}
      </Field>
    </DialogForm>
  );
}
