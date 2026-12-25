"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { CalendarPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { CalendarDialog, type CalendarSubject } from "@/components/calendar-dialog";
import { Field, fieldErrors } from "@/components/field";
import { PageHeader } from "@/components/page-header";
import { Panel, Section } from "@/components/section";
import { RelativeTime } from "@/components/time";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTransientState } from "@/hooks/use-transient-state";
import { request } from "@/lib/api";
import { useSchedules, useSession } from "@/lib/directory";
import { queries } from "@/lib/queries";

import { NotificationRules } from "./notification-rules";
import { ProfileForm } from "./profile-form";

export function SettingsPage() {
  const { signedInByProxy } = useSession();
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid max-w-3xl gap-10">
        <NotificationRules />
        <ProfileForm />
        <Calendars />
        {!signedInByProxy && <Password />}
      </div>
    </>
  );
}

function Calendars() {
  const schedules = useSchedules();
  const { data: feeds = [] } = useQuery(queries.calendarFeeds);
  const [subject, setSubject] = useTransientState<CalendarSubject | null>(null);
  const subjects: CalendarSubject[] = [
    { scheduleId: null, name: "your shifts" },
    ...[...schedules.values()].filter((s) => feeds.some((f) => f.scheduleId === s.id)).map((s) => ({ scheduleId: s.id, name: s.name })),
  ];
  return (
    <div id="calendar" className="scroll-mt-20">
      <Section title="Calendar" note="Shifts in Google Calendar, Outlook or Apple Calendar">
        <Panel className="divide-y">
          {subjects.map((s) => {
            const feed = feeds.find((f) => f.scheduleId === s.scheduleId);
            return (
              <div key={s.scheduleId} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{s.scheduleId === null ? "All of your shifts" : s.name}</p>
                  <p className="text-muted-foreground">
                    {!feed && "Not shared with any calendar yet"}
                    {feed && !feed.lastFetchedAt && "No calendar has read it yet"}
                    {feed?.lastFetchedAt && <>Last read by a calendar <RelativeTime at={feed.lastFetchedAt} /></>}
                  </p>
                </div>
                <Button variant="outline" onClick={() => setSubject(s)}>{feed ? "Manage" : <><CalendarPlus /> Add to calendar</>}</Button>
              </div>
            );
          })}
          <p className="px-4 py-3 text-xs text-muted-foreground">To follow everyone in a schedule, open the schedule and choose Add to calendar from its menu.</p>
        </Panel>
      </Section>
      <CalendarDialog subject={subject} onClose={() => setSubject(null)} />
    </div>
  );
}

function Password() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const { user } = useSession();
  const save = useMutation({
    mutationFn: () => request("PUT", "/me/password", { current, new: next }),
    onSuccess: () => {
      setCurrent("");
      setNext("");
      toast.success("Your password is changed. Other devices have been signed out.");
    },
  });
  const errors = fieldErrors(save.error);
  return (
    <Section title="Password">
      <Panel>
        <form
          noValidate
          className="grid gap-4 p-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          {/* Tells password managers whose password this is. */}
          <input type="text" name="username" autoComplete="username" value={user.email} readOnly hidden />
          <Field label="Current password" error={errors.current}>
            {(control) => <Input {...control} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />}
          </Field>
          <Field label="New password" error={errors.new}>
            {(control) => <Input {...control} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />}
          </Field>
          <div className="sm:col-span-2"><Button type="submit" size="lg" variant="outline" disabled={save.isPending || !next}>Change password</Button></div>
        </form>
      </Panel>
    </Section>
  );
}
