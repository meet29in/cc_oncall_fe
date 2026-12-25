"use client";

import { UserRoundPlus, X } from "lucide-react";

import { Person } from "@/components/person";
import { PersonPicker } from "@/components/person-picker";
import { MoveButtons, moved } from "@/components/reorder";
import { Button } from "@/components/ui/button";
import { canBePaged, useTeams, useUsers } from "@/lib/directory";

/** The people in a rotation, in the order they take their turns. */
export function MembersField({ members, teamId, error, onChange }: { members: string[]; teamId: string; error?: string; onChange: (members: string[]) => void }) {
  const team = useTeams().get(teamId);
  const users = useUsers();
  return (
    <fieldset className="grid gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">People, in the order they take turns</legend>
      {members.length > 0 && (
        <ol className="divide-y rounded-lg border">
          {members.map((id, i) => {
            const name = users.get(id)?.name ?? "this person";
            return (
              <li key={`${id} ${i}`} className="flex items-center gap-2 py-1 pr-1 pl-3 text-sm">
                <span className="w-4 text-muted-foreground">{i + 1}</span>
                <Person id={id} className="flex-1" />
                {!canBePaged(users.get(id)) && <span className="text-xs text-caution">{users.get(id)?.active ? "Can only view" : "Has left"}</span>}
                <MoveButtons what={name} index={i} count={members.length} onMove={(to) => onChange(moved(members, i, to))} />
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${name}`} onClick={() => onChange(members.toSpliced(i, 1))}><X /></Button>
              </li>
            );
          })}
        </ol>
      )}
      <div>
        <PersonPicker first={team?.members.map((m) => m.userId) ?? []} heading={`${team?.name ?? "This"} team`} exclude={members} onChange={(id) => onChange([...members, id])}>
          <Button type="button" variant="outline" aria-invalid={!!error}><UserRoundPlus /> Add a person</Button>
        </PersonPicker>
      </div>
      {error && <p role="alert" className="text-xs text-alarm">{error}</p>}
    </fieldset>
  );
}
