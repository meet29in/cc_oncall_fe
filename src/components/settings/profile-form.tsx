"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Field, fieldErrors } from "@/components/field";
import { Panel, Section } from "@/components/section";
import { TimezonePicker } from "@/components/timezone-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { request } from "@/lib/api";
import { useSession } from "@/lib/directory";

export function ProfileForm() {
  const client = useQueryClient();
  const { user } = useSession();
  const [draft, setDraft] = useState({ name: user.name, timezone: user.timezone, phone: user.phone ?? "", slackUserId: user.slackUserId ?? "" });
  const change = (next: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...next }));
  const save = useMutation({
    mutationFn: () =>
      request("PUT", `/users/${user.id}`, {
        name: draft.name, email: user.email, role: user.role, timezone: draft.timezone, phone: draft.phone.trim() || null, slackUserId: draft.slackUserId.trim() || null, password: "",
      }),
    onSuccess: async () => {
      await Promise.all([client.invalidateQueries({ queryKey: ["users"] }), client.invalidateQueries({ queryKey: ["me"], exact: true })]);
      toast.success("Your details are saved");
    },
  });
  const errors = fieldErrors(save.error);
  return (
    <Section title="Your details">
      <Panel>
        <form
          noValidate
          className="grid gap-4 p-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <Field label="Name" error={errors.name}>{(control) => <Input {...control} autoComplete="name" value={draft.name} onChange={(e) => change({ name: e.target.value })} />}</Field>
          <Field label="Email" hint="Only an admin can change this.">{(control) => <Input {...control} value={user.email} readOnly className="text-muted-foreground" />}</Field>
          <Field label="Phone" hint="For text messages and calls" error={errors.phone}>
            {(control) => <Input {...control} type="tel" autoComplete="tel" placeholder="+14155550123" value={draft.phone} onChange={(e) => change({ phone: e.target.value })} />}
          </Field>
          <Field label="Slack member ID" hint="In Slack: your profile, More, Copy member ID" error={errors.slackUserId}>
            {(control) => <Input {...control} placeholder="U012AB3CD" value={draft.slackUserId} onChange={(e) => change({ slackUserId: e.target.value })} />}
          </Field>
          <Field label="Home timezone" hint="Decides which hours count as your nights and weekends in analytics" error={errors.timezone} className="sm:col-span-2">
            {(control) => <TimezonePicker {...control} invalid={!!errors.timezone} className="w-full sm:w-1/2" value={draft.timezone} onChange={(timezone) => change({ timezone })} />}
          </Field>
          <div className="sm:col-span-2"><Button type="submit" size="lg" disabled={save.isPending}>Save details</Button></div>
        </form>
      </Panel>
    </Section>
  );
}
