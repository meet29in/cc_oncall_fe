"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, BellOff, BellRing, Check, CheckCheck, ChevronRight, CircleCheck, ChevronsUp, MessageSquareText, SkipForward, Siren, TriangleAlert, type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Field, fieldErrors } from "@/components/field";
import { PageSkeleton } from "@/components/page-skeleton";
import { Person } from "@/components/person";
import { PersonCard } from "@/components/person-card";
import { Empty, Panel, Section } from "@/components/section";
import { RelativeTime, Time } from "@/components/time";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { request } from "@/lib/api";
import { useSession, useTeams, useUsers } from "@/lib/directory";
import { useNow } from "@/lib/now";
import { optional, queries } from "@/lib/queries";
import { length } from "@/lib/time";
import type { IncidentDetail, LogEntry, LogEvent } from "@/lib/types";
import { cn } from "@/lib/utils";

import { Escalation } from "./escalation";
import { Notifications } from "./notifications";
import { SeverityMark, StatusBadge } from "./status";
import { useIncidentAction } from "./use-incident-action";

export function IncidentConsole({ id }: { id: string }) {
  const { data: incident, error } = useQuery(optional(queries.incident(id)));
  if (error && !incident) {
    return <Empty title="This incident is not here" action={<Button asChild><Link href="/incidents">All incidents</Link></Button>}>{error.message}</Empty>;
  }
  if (!incident) return <PageSkeleton />;
  return (
    <article className="max-lg:pb-20">
      <Header incident={incident} />
      <div className="grid items-start gap-8 2xl:grid-cols-[minmax(0,1fr)_20rem]">
        <History incident={incident} />
        <div className="grid gap-8 max-2xl:order-first md:max-2xl:grid-cols-2">
          <Escalation incident={incident} />
          <Notifications incident={incident} />
        </div>
      </div>
      <Alerts incident={incident} />
    </article>
  );
}

function Header({ incident }: { incident: IncidentDetail }) {
  const { canRespond } = useSession();
  const { data: services } = useQuery(optional(queries.services));
  const teams = useTeams();
  const now = useNow();
  const act = useIncidentAction(incident.id);
  const service = services?.find((s) => s.id === incident.serviceId);
  const team = teams.get(service?.teamId ?? "");
  const origin = [service?.name, team && `${team.name} team`].filter(Boolean).join(", ");
  const { status } = incident;
  const since = (t: string) => length(Date.parse(t) - Date.parse(incident.triggeredAt));

  return (
    <header className="mb-7">
      <Link href="/incidents" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground lg:hidden">
        <ArrowLeft className="size-4" aria-hidden /> All incidents
      </Link>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
        <StatusBadge status={status} />
        <SeverityMark severity={incident.severity} />
        <span>#{incident.number}</span>
      </div>
      <h1 className="mt-2 text-[1.625rem] leading-tight font-bold tracking-tight break-words">{incident.title}</h1>
      <p className="mt-1 text-muted-foreground">
        {origin && `${origin}. `}Reported by {incident.source}
        {incident.alertCount > 1 && `, ${incident.alertCount} alerts in all, the last `}
        {incident.alertCount > 1 && <RelativeTime at={incident.lastAlertAt} />}.
      </p>

      <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3 text-sm">
        <Fact label="Triggered"><Time at={incident.triggeredAt} /></Fact>
        {incident.acknowledgedAt && (
          <Fact label="Acknowledged">after {since(incident.acknowledgedAt)}{incident.acknowledgedBy && <> by <PersonCard id={incident.acknowledgedBy} /></>}</Fact>
        )}
        {incident.resolvedAt ? (
          <Fact label="Resolved">after {since(incident.resolvedAt)}{incident.resolvedBy ? <> by <PersonCard id={incident.resolvedBy} /></> : " by monitoring"}</Fact>
        ) : (
          <Fact label="Open for">{length(now - Date.parse(incident.triggeredAt))}</Fact>
        )}
      </dl>

      {canRespond && status !== "resolved" && (
        // On a phone the buttons sit above the bottom bar, within reach of a thumb.
        <div className="mt-5 flex gap-2 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-[calc(3.5rem+env(safe-area-inset-bottom))] max-lg:z-20 max-lg:border-t max-lg:bg-card max-lg:p-3">
          {status === "triggered" && (
            <Button size="lg" className="h-11 px-5 text-base max-lg:flex-[2] max-lg:px-2" disabled={act.isPending} onClick={() => act.mutate("acknowledge")}><Check className="size-5" /> Acknowledge</Button>
          )}
          <Button size="lg" variant={status === "triggered" ? "outline" : "default"} className="h-11 px-4 text-base max-lg:flex-1 max-lg:px-2" disabled={act.isPending} onClick={() => act.mutate("resolve")}>Resolve</Button>
          {status === "triggered" && (
            <Button size="lg" variant="outline" className="h-11 px-4 text-base max-lg:flex-1 max-lg:px-2" disabled={act.isPending} onClick={() => act.mutate("escalate")}>
              <ChevronsUp className="max-lg:hidden" /> {incident.nextEscalationAt ? "Escalate" : "Page again"}
            </Button>
          )}
        </div>
      )}
    </header>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 flex min-h-7 flex-wrap items-center gap-x-1.5">{children}</dd>
    </div>
  );
}

const events: Record<LogEvent, { icon: LucideIcon; className: string }> = {
  triggered: { icon: Siren, className: "bg-alarm text-background" },
  severity_raised: { icon: TriangleAlert, className: "bg-alarm text-background" },
  escalated: { icon: ChevronsUp, className: "bg-foreground/75 text-background" },
  step_skipped: { icon: SkipForward, className: "bg-alarm-soft text-alarm" },
  escalation_exhausted: { icon: BellOff, className: "bg-alarm text-background" },
  notified: { icon: BellRing, className: "text-muted-foreground" },
  notification_failed: { icon: TriangleAlert, className: "bg-alarm-soft text-alarm" },
  acknowledged: { icon: CheckCheck, className: "bg-caution text-background" },
  resolved: { icon: CircleCheck, className: "bg-clear text-background" },
  note: { icon: MessageSquareText, className: "bg-primary text-primary-foreground" },
};

function History({ incident }: { incident: IncidentDetail }) {
  const entries = incident.timeline.toReversed();
  return (
    <Section title="What has happened" note="Newest first. Entries cannot be changed.">
      <Panel>
        <NoteForm id={incident.id} />
        <ol className="px-4 py-4">
          {entries.map((entry, i) => <Entry key={entry.id} entry={entry} last={i === entries.length - 1} />)}
        </ol>
      </Panel>
    </Section>
  );
}

function Entry({ entry, last }: { entry: LogEntry; last: boolean }) {
  const users = useUsers();
  const { icon: Icon, className } = events[entry.event];
  const minor = entry.event === "notified";
  return (
    <li className={cn("relative flex gap-3", last ? "pb-0" : minor ? "pb-2.5" : "pb-4")}>
      {!last && <span aria-hidden className="absolute top-6 bottom-0 left-3 w-px bg-border" />}
      <span className={cn("grid size-6 shrink-0 place-items-center rounded-full", className)}><Icon className="size-3.5" aria-hidden /></span>
      <div className={cn("flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4 pt-0.5 text-sm", minor && "text-muted-foreground")}>
        <div className="min-w-0">
          {entry.event === "note" && <Person id={entry.actorUserId ?? ""} className="font-semibold" />}
          <p className={cn("break-words whitespace-pre-wrap", entry.event === "note" && "mt-1 rounded-lg bg-muted px-3 py-2")}>{entry.message}</p>
          {entry.event !== "note" && entry.actorUserId && !entry.message.includes(users.get(entry.actorUserId)?.name ?? "") && <Person id={entry.actorUserId} />}
        </div>
        <Time at={entry.createdAt} className="shrink-0 text-xs text-muted-foreground" />
      </div>
    </li>
  );
}

function NoteForm({ id }: { id: string }) {
  const client = useQueryClient();
  const { canRespond } = useSession();
  const [note, setNote] = useState("");
  const add = useMutation({
    mutationFn: () => request<IncidentDetail>("POST", `/incidents/${id}/notes`, { note }),
    onSuccess: (detail) => {
      client.setQueryData(queries.incident(id).queryKey, detail);
      setNote("");
    },
  });
  if (!canRespond) return null;
  return (
    <form
      className="flex items-end gap-2 border-b p-4"
      onSubmit={(event) => {
        event.preventDefault();
        add.mutate();
      }}
    >
      <Field label="Add a note" error={fieldErrors(add.error).note} className="flex-1">
        {(control) => (
          <Textarea
            {...control} rows={1} className="min-h-9" placeholder="What did you find, or try?" value={note} onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.form?.requestSubmit();
            }}
          />
        )}
      </Field>
      <Button type="submit" size="lg" variant="outline" disabled={add.isPending || !note.trim()}>Add</Button>
    </form>
  );
}

function Alerts({ incident }: { incident: IncidentDetail }) {
  const { alerts, alertCount } = incident;
  return (
    <Section title="Alerts received" note={alertCount > alerts.length ? `The last ${alerts.length} of ${alertCount}` : `${alertCount}`} className="mt-8">
      <Panel className="divide-y overflow-hidden">
        {alerts.map((alert) => (
          <details key={alert.id} className="group">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-sm outline-none hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
              <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden />
              <span className="min-w-0 flex-1 truncate">{alert.summary || `${alert.action[0].toUpperCase()}${alert.action.slice(1)}`}</span>
              <Time at={alert.receivedAt} className="shrink-0 text-xs text-muted-foreground" />
            </summary>
            <pre className="max-h-96 overflow-auto border-t bg-muted px-4 py-3 text-xs">{JSON.stringify(alert.payload, null, 2)}</pre>
          </details>
        ))}
      </Panel>
    </Section>
  );
}
