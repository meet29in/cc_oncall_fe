"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { DialogForm, FormDialog } from "@/components/dialog-form";
import { Field, fieldErrors } from "@/components/field";
import { TimezonePicker } from "@/components/timezone-picker";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { request } from "@/lib/api";
import { useSession } from "@/lib/directory";
import type { Role, User } from "@/lib/types";

export const roles: Record<Role, { label: string; can: string }> = {
  responder: { label: "Responder", can: "Takes shifts, answers incidents, and sets up what their teams own." },
  viewer: { label: "Viewer", can: "Sees everything and changes nothing. Never put on call." },
  admin: { label: "Admin", can: "Everything a responder does, for every team, and manages people." },
};

export function UserDialog({ form, onClose }: { form: { user?: User } | null; onClose: () => void }) {
  return <FormDialog open={form !== null} onClose={onClose}><UserForm user={form?.user} onClose={onClose} /></FormDialog>;
}

function UserForm({ user, onClose }: { user?: User; onClose: () => void }) {
  const client = useQueryClient();
  const { user: me, signedInByProxy } = useSession();
  const [draft, setDraft] = useState({
    name: user?.name ?? "", email: user?.email ?? "", role: user?.role ?? ("responder" as Role), timezone: user?.timezone ?? me.timezone,
    phone: user?.phone ?? "", slackUserId: user?.slackUserId ?? "", password: "",
  });
  const change = (next: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...next }));
  const save = useMutation({
    mutationFn: () => {
      const body = { ...draft, phone: draft.phone.trim() || null, slackUserId: draft.slackUserId.trim() || null };
      return user ? request("PUT", `/users/${user.id}`, body) : request("POST", "/users", body);
    },
    onSuccess: async () => {
      await Promise.all([client.invalidateQueries({ queryKey: ["users"] }), client.invalidateQueries({ queryKey: ["me"], exact: true })]);
      toast.success(user ? `${draft.name} is saved` : `${draft.name} is added. Put them in a team next.`);
      onClose();
    },
  });
  const errors = fieldErrors(save.error);
  const text = (key: "name" | "email" | "phone" | "slackUserId" | "password", label: string, props: React.ComponentProps<typeof Input> & { hint?: string } = {}) => {
    const { hint, ...input } = props;
    return <Field label={label} hint={hint} error={errors[key]}>{(control) => <Input {...control} {...input} value={draft[key]} onChange={(e) => change({ [key]: e.target.value })} />}</Field>;
  };
  return (
    <DialogForm title={user ? `Edit ${user.name}` : "Add a person"} submit={user ? "Save" : "Add person"} pending={save.isPending} onSubmit={() => save.mutate()} onCancel={onClose}>
      {text("name", "Name", { autoFocus: true, autoComplete: "off" })}
      {text("email", "Email", { type: "email", autoComplete: "off" })}
      <Field label="Role" error={errors.role} hint={roles[draft.role].can}>
        {(control) => (
          <Select value={draft.role} onValueChange={(role) => change({ role: role as Role })}>
            <SelectTrigger {...control} className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(roles).map(([value, { label }]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
          </Select>
        )}
      </Field>
      <Field label="Timezone" error={errors.timezone}>
        {(control) => <TimezonePicker {...control} invalid={!!errors.timezone} className="w-full" value={draft.timezone} onChange={(timezone) => change({ timezone })} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        {text("phone", "Phone", { type: "tel", placeholder: "+14155550123", autoComplete: "off" })}
        {text("slackUserId", "Slack member ID", { placeholder: "U012AB3CD", autoComplete: "off" })}
      </div>
      {!signedInByProxy && text("password", user ? "New password" : "First password", {
        type: "password", autoComplete: "new-password",
        hint: user ? "Leave empty to keep the current one. A new one signs them out everywhere." : "Share it with them in person. They can change it under Settings.",
      })}
    </DialogForm>
  );
}
