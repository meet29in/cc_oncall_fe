"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UserRoundPlus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { DialogForm, FormDialog } from "@/components/dialog-form";
import { Field, fieldErrors } from "@/components/field";
import { Person } from "@/components/person";
import { PersonPicker } from "@/components/person-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { request } from "@/lib/api";
import { useUsers } from "@/lib/directory";
import type { Team, TeamRole } from "@/lib/types";

export function TeamDialog({ form, onClose }: { form: { team?: Team } | null; onClose: () => void }) {
  return <FormDialog open={form !== null} onClose={onClose}><TeamForm team={form?.team} onClose={onClose} /></FormDialog>;
}

function TeamForm({ team, onClose }: { team?: Team; onClose: () => void }) {
  const client = useQueryClient();
  const users = useUsers();
  const [name, setName] = useState(team?.name ?? "");
  const [description, setDescription] = useState(team?.description ?? "");
  const [members, setMembers] = useState(team?.members ?? []);
  const save = useMutation({
    mutationFn: () => (team ? request("PUT", `/teams/${team.id}`, { name, description, members }) : request("POST", "/teams", { name, description, members })),
    onSuccess: async () => {
      await Promise.all([client.invalidateQueries({ queryKey: ["teams"] }), client.invalidateQueries({ queryKey: ["me"], exact: true })]);
      toast.success(`${name} is saved`);
      onClose();
    },
  });
  const errors = fieldErrors(save.error);
  return (
    <DialogForm title={team ? `Edit ${team.name}` : "Add a team"} submit={team ? "Save" : "Add team"} pending={save.isPending} onSubmit={() => save.mutate()} onCancel={onClose}>
      <Field label="Name" error={errors.name}>{(control) => <Input {...control} autoFocus={!team} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
      <Field label="What it looks after (optional)">{(control) => <Input {...control} value={description} onChange={(e) => setDescription(e.target.value)} />}</Field>
      <fieldset className="grid gap-1.5">
        <legend className="mb-1.5 font-medium">Members</legend>
        {members.length > 0 && (
          <ul className="max-h-72 divide-y overflow-y-auto rounded-lg border">
            {members.map(({ userId, role }, i) => {
              const who = users.get(userId)?.name ?? "this person";
              const error = errors[`members.${i}`];
              return (
                <li key={userId} className="py-1 pr-1 pl-3">
                  <div className="flex items-center gap-2">
                    <Person id={userId} className="flex-1" />
                    <Select value={role} onValueChange={(next) => setMembers(members.with(i, { userId, role: next as TeamRole }))}>
                      <SelectTrigger size="sm" aria-label={`Role of ${who}`} className="w-28"><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="member">Member</SelectItem><SelectItem value="manager">Manager</SelectItem></SelectContent>
                    </Select>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${who}`} onClick={() => setMembers(members.toSpliced(i, 1))}><X /></Button>
                  </div>
                  {error && <p role="alert" className="pb-1 text-xs text-alarm">{error}</p>}
                </li>
              );
            })}
          </ul>
        )}
        <div>
          <PersonPicker viewers exclude={members.map((m) => m.userId)} onChange={(userId) => setMembers([...members, { userId, role: "member" }])}>
            <Button type="button" variant="outline"><UserRoundPlus /> Add a person</Button>
          </PersonPicker>
        </div>
        <p className="text-xs text-muted-foreground">Managers can change who is in the team.</p>
      </fieldset>
    </DialogForm>
  );
}
