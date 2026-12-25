"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, UserRoundX } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import { ConfirmDialog, type Confirmation } from "@/components/confirm";
import { PageHeader } from "@/components/page-header";
import { Person } from "@/components/person";
import { PersonCard } from "@/components/person-card";
import { Empty, Panel, Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { useTransientState } from "@/hooks/use-transient-state";
import { request } from "@/lib/api";
import { useSchedules, useSession, useTeams, useUsers } from "@/lib/directory";
import { useNow } from "@/lib/now";
import { queries } from "@/lib/queries";
import { clock, zoneCity } from "@/lib/time";
import type { Team, User } from "@/lib/types";

import { TeamDialog } from "./team-dialog";
import { UserDialog, roles } from "./user-dialog";

export function TeamsPage() {
  const client = useQueryClient();
  const teams = [...useTeams().values()];
  const users = [...useUsers().values()];
  const { user: me, isAdmin } = useSession();
  const now = useNow();
  const [teamForm, setTeamForm] = useTransientState<{ team?: Team } | null>(null);
  const [userForm, setUserForm] = useTransientState<{ user?: User } | null>(null);
  const [confirmation, setConfirmation] = useTransientState<Confirmation | null>(null);
  const addTeam = isAdmin && <Button size="lg" onClick={() => setTeamForm({})}><Plus /> Add team</Button>;

  const removeUser = (user: User) =>
    setConfirmation({
      title: `Remove ${user.name}?`,
      description: "They are signed out and can no longer be paged. Their past shifts and incidents stay.",
      action: "Remove person",
      run: async () => {
        await request("DELETE", `/users/${user.id}`);
        await client.invalidateQueries();
        toast.success(`${user.name} is removed`);
      },
    });

  return (
    <>
      <PageHeader title="Teams" actions={addTeam}>Teams own schedules, escalation policies and services. Their members can change them.</PageHeader>
      {teams.length === 0 && <Panel><Empty title="No teams yet" action={addTeam}>Start with a team. Then give it a schedule.</Empty></Panel>}
      <div className="grid items-start gap-4 md:grid-cols-2">
        {teams.map((team) => <TeamCard key={team.id} team={team} onEdit={() => setTeamForm({ team })} onConfirm={setConfirmation} />)}
      </div>

      <Section title="People" note={`${users.filter((u) => u.active).length}`} className="mt-10" actions={isAdmin && <Button variant="outline" className="bg-card" onClick={() => setUserForm({})}><Plus /> Add person</Button>}>
        <Panel>
          <ul className="divide-y">
            {users.filter((user) => user.active).map((user) => (
              <li key={user.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-2 text-sm md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_7rem_minmax(0,1fr)_5rem]">
                <PersonCard id={user.id} />
                <a href={`mailto:${user.email}`} className="truncate text-muted-foreground hover:underline max-md:order-3">{user.email}</a>
                <span className="text-muted-foreground max-md:hidden">{roles[user.role].label}</span>
                <span className="truncate text-muted-foreground max-md:hidden">{clock(now, user.timezone)} in {zoneCity(user.timezone)}</span>
                <span className="flex min-h-7 justify-end">
                  {isAdmin && <Button variant="ghost" size="icon-sm" aria-label={`Edit ${user.name}`} onClick={() => setUserForm({ user })}><Pencil /></Button>}
                  {isAdmin && user.id !== me.id && <Button variant="ghost" size="icon-sm" aria-label={`Remove ${user.name}`} onClick={() => removeUser(user)}><UserRoundX /></Button>}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </Section>

      <TeamDialog form={teamForm} onClose={() => setTeamForm(null)} />
      <UserDialog form={userForm} onClose={() => setUserForm(null)} />
      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
    </>
  );
}

function TeamCard({ team, onEdit, onConfirm }: { team: Team; onEdit: () => void; onConfirm: (confirmation: Confirmation) => void }) {
  const client = useQueryClient();
  const { isAdmin, canManageTeam } = useSession();
  const schedules = [...useSchedules().values()].filter((s) => s.teamId === team.id);
  const { data: policies = [] } = useQuery(queries.policies);
  const { data: services = [] } = useQuery(queries.services);
  const owned = [
    { label: "Schedules", items: schedules.map((s) => ({ ...s, href: `/schedules/${s.id}` })) },
    { label: "Policies", items: policies.filter((p) => p.teamId === team.id).map((p) => ({ ...p, href: `/escalation-policies/${p.id}` })) },
    { label: "Services", items: services.filter((s) => s.active && s.teamId === team.id).map((s) => ({ ...s, href: "/services" })) },
  ];
  return (
    <Panel className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">{team.name}</h2>
          <p className="text-sm text-muted-foreground">{team.description}</p>
        </div>
        {canManageTeam(team.id) && (
          <div className="flex">
            <Button variant="ghost" size="icon" aria-label={`Edit ${team.name}`} onClick={onEdit}><Pencil /></Button>
            {isAdmin && (
              <Button
                variant="ghost" size="icon" aria-label={`Delete ${team.name}`}
                onClick={() =>
                  onConfirm({
                    title: `Delete ${team.name}?`, description: "The people in it stay. A team that still owns schedules, policies or services cannot be deleted.", action: "Delete team",
                    run: async () => {
                      await request("DELETE", `/teams/${team.id}`);
                      await client.invalidateQueries({ queryKey: ["teams"] });
                      toast.success(`${team.name} is deleted`);
                    },
                  })
                }
              >
                <Trash2 />
              </Button>
            )}
          </div>
        )}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
        {team.members.map(({ userId, role }) => (
          <li key={userId} className="inline-flex items-center gap-1.5"><Person id={userId} />{role === "manager" && <span className="text-xs text-muted-foreground">manager</span>}</li>
        ))}
        {team.members.length === 0 && <li className="text-muted-foreground">Nobody is in this team yet.</li>}
      </ul>
      <dl className="mt-4 grid gap-1 border-t pt-3 text-sm">
        {owned.filter(({ items }) => items.length > 0).map(({ label, items }) => (
          <div key={label} className="grid grid-cols-[5.5rem_minmax(0,1fr)]">
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{items.map((item, i) => <span key={item.id}>{i > 0 && ", "}<Link href={item.href} className="link">{item.name}</Link></span>)}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
