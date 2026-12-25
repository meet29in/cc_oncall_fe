"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, CalendarOff, CalendarX2, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog, type Confirmation } from "@/components/confirm";
import { DialogForm, FormDialog } from "@/components/dialog-form";
import { Field } from "@/components/field";
import { PageHeader } from "@/components/page-header";
import { Empty, Panel, Section } from "@/components/section";
import { RelativeTime } from "@/components/time";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useBoard } from "@/hooks/use-board";
import { useTransientState } from "@/hooks/use-transient-state";
import { request } from "@/lib/api";
import { needsCover } from "@/lib/board";
import { useSchedules, useSession, useUsers } from "@/lib/directory";
import { firstName } from "@/lib/people";
import { queries } from "@/lib/queries";
import { length, span } from "@/lib/time";
import type { Span, Swap } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useDisplayZone } from "@/lib/zone";

import { SwapDialog, type SwapDraft } from "./swap-dialog";
import { TimeOffDialog, kinds } from "./time-off-dialog";

const refreshed = ["swaps", "schedules", "oncall", "users"];

export function SwapsPage() {
  const { user, canRespond } = useSession();
  const { data: swaps } = useQuery(queries.swaps);
  const [draft, setDraft] = useTransientState<SwapDraft | null>(null);
  const [addingTimeOff, setAddingTimeOff] = useTransientState(false);

  const pending = swaps?.filter((swap) => swap.status === "pending") ?? [];
  const forYou = pending.filter((swap) => swap.teammateId === user.id);
  const byYou = pending.filter((swap) => swap.requesterId === user.id);
  const others = pending.filter((swap) => !forYou.includes(swap) && !byYou.includes(swap));
  const past = swaps?.filter((swap) => swap.status !== "pending") ?? [];

  return (
    <>
      <PageHeader
        title="Swaps and time off"
        actions={canRespond && (
          <>
            <Button size="lg" variant="outline" onClick={() => setAddingTimeOff(true)}><CalendarOff /> Add time off</Button>
            <Button size="lg" onClick={() => setDraft({})}><ArrowLeftRight /> Ask for a swap</Button>
          </>
        )}
      >
        Trade shifts with teammates. A schedule changes only when the person you asked agrees.
      </PageHeader>
      {!swaps ? <Skeleton className="h-96" /> : (
        <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="grid gap-8">
            <Section title="Waiting for you">
              <Panel className="divide-y">
                {forYou.length === 0 && <p className="px-4 py-5 text-sm text-muted-foreground">Nobody is waiting for an answer from you.</p>}
                {forYou.map((swap) => <Request key={swap.id} swap={swap} />)}
              </Panel>
            </Section>
            {byYou.length > 0 && <Section title="You have asked"><Panel className="divide-y">{byYou.map((swap) => <Request key={swap.id} swap={swap} />)}</Panel></Section>}
            {others.length > 0 && <Section title="Between others"><Panel className="divide-y">{others.map((swap) => <Request key={swap.id} swap={swap} />)}</Panel></Section>}
            {past.length > 0 && <Section title="Earlier"><Panel className="divide-y">{past.map((swap) => <Request key={swap.id} swap={swap} />)}</Panel></Section>}
          </div>
          <TimeOffList onSwap={setDraft} />
        </div>
      )}
      <SwapDialog draft={draft} onClose={() => setDraft(null)} />
      <TimeOffDialog open={addingTimeOff} onClose={() => setAddingTimeOff(false)} />
    </>
  );
}

const outcomes: Record<Swap["status"], { label: string; className: string }> = {
  pending: { label: "Waiting", className: "text-muted-foreground" },
  approved: { label: "Agreed", className: "text-foreground font-semibold" },
  declined: { label: "Declined", className: "text-muted-foreground" },
  cancelled: { label: "Withdrawn", className: "text-muted-foreground" },
  expired: { label: "Ran out of time", className: "text-muted-foreground" },
};

function Request({ swap }: { swap: Swap }) {
  const client = useQueryClient();
  const { user } = useSession();
  const users = useUsers();
  const schedule = useSchedules().get(swap.scheduleId);
  const [declining, setDeclining] = useTransientState(false);
  const nameOf = (id: string) => (id === user.id ? "You" : firstName(users.get(id)?.name ?? "Someone"));
  const decide = useMutation({
    mutationFn: ({ action, note }: { action: "approve" | "decline" | "cancel"; note?: string }) =>
      request<Swap>("POST", `/swaps/${swap.id}/${action}`, action === "decline" ? { note: note ?? "" } : undefined),
    onSuccess: (_, { action }) => {
      setDeclining(false);
      if (action === "approve") toast.success("Done. The schedule has been changed for both of you.");
    },
    onSettled: () => refreshed.forEach((key) => void client.invalidateQueries({ queryKey: [key] })),
  });
  const pending = swap.status === "pending";

  return (
    <div className={cn("px-4 py-3.5", !pending && "text-muted-foreground")}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="font-semibold text-foreground">
          {swap.requesterId === user.id ? `You asked ${users.get(swap.teammateId)?.name}` : `${users.get(swap.requesterId)?.name} asked ${swap.teammateId === user.id ? "you" : users.get(swap.teammateId)?.name}`}
        </p>
        <p className="text-sm text-muted-foreground"><span className={outcomes[swap.status].className}>{outcomes[swap.status].label}</span>, <RelativeTime at={swap.decidedAt ?? swap.createdAt} /></p>
      </div>
      <ul className="mt-2 grid gap-1.5 text-sm">
        <Trade who={nameOf(swap.teammateId)} takes={swap.give} />
        {swap.take && <Trade who={nameOf(swap.requesterId)} takes={swap.take} />}
      </ul>
      <p className="mt-1.5 text-sm text-muted-foreground">{schedule?.name ?? "An archived schedule"}{!swap.take && ", with nothing in return"}</p>
      {swap.message && <blockquote className="mt-2 rounded-lg bg-muted px-3 py-2 text-sm whitespace-pre-wrap text-foreground">{swap.message}</blockquote>}
      {swap.decisionNote && <p className="mt-2 text-sm">{nameOf(swap.teammateId)} replied: {swap.decisionNote}</p>}
      {pending && swap.teammateId === user.id && (
        <div className="mt-3 flex gap-2">
          <Button size="lg" disabled={decide.isPending} onClick={() => decide.mutate({ action: "approve" })}>{swap.take ? "Swap shifts" : "Take the shift"}</Button>
          <Button size="lg" variant="outline" disabled={decide.isPending} onClick={() => setDeclining(true)}>Decline</Button>
        </div>
      )}
      {pending && swap.requesterId === user.id && (
        <Button className="mt-3" variant="outline" disabled={decide.isPending} onClick={() => decide.mutate({ action: "cancel" })}>Withdraw request</Button>
      )}
      <FormDialog open={declining} onClose={() => setDeclining(false)}>
        <DeclineForm name={nameOf(swap.requesterId)} pending={decide.isPending} onDecline={(note) => decide.mutate({ action: "decline", note })} onClose={() => setDeclining(false)} />
      </FormDialog>
    </div>
  );
}

function Trade({ who, takes }: { who: string; takes: Span }) {
  const { zone } = useDisplayZone();
  return (
    <li className="flex flex-wrap gap-x-2">
      <span className="w-32 truncate">{who} {who === "You" ? "take" : "takes"}</span>
      <span className="text-foreground">{span(takes.start, takes.end, zone)}</span>
      <span className="text-muted-foreground">{length(Date.parse(takes.end) - Date.parse(takes.start))}</span>
    </li>
  );
}

function DeclineForm({ name, pending, onDecline, onClose }: { name: string; pending: boolean; onDecline: (note: string) => void; onClose: () => void }) {
  const [note, setNote] = useState("");
  return (
    <DialogForm title={`Decline ${name}’s request?`} description="Nothing changes on the schedule." submit="Decline" pending={pending} onSubmit={() => onDecline(note)} onCancel={onClose}>
      <Field label="Reason (optional)" hint={`${name} will see this.`}>{(control) => <Textarea {...control} autoFocus rows={2} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
    </DialogForm>
  );
}

function TimeOffList({ onSwap }: { onSwap: (draft: SwapDraft) => void }) {
  const client = useQueryClient();
  const { user } = useSession();
  const { zone } = useDisplayZone();
  const schedules = useSchedules();
  const { data: timeOff } = useQuery(queries.timeOff);
  const { data: swaps = [] } = useQuery(queries.swaps);
  const { board = [] } = useBoard();
  const [confirmation, setConfirmation] = useTransientState<Confirmation | null>(null);
  const uncovered = needsCover(board.flatMap((entry) => entry.conflicts), swaps, user.id);

  return (
    <Section title="Your time off">
      <Panel className="divide-y">
        {!timeOff && <Skeleton className="h-24" />}
        {timeOff?.length === 0 && <Empty title="None planned">Add time off to find out early which shifts need cover.</Empty>}
        {timeOff?.map((entry) => {
          const clashes = uncovered.filter(({ conflict }) => conflict.timeOff.id === entry.id);
          return (
            <div key={entry.id} className="px-4 py-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{kinds[entry.kind]}{entry.note && `: ${entry.note}`}</p>
                  <p className="text-muted-foreground">{span(entry.start, entry.end, zone)}</p>
                </div>
                <Button
                  variant="ghost" size="icon-sm" aria-label={`Remove ${kinds[entry.kind].toLowerCase()}`}
                  onClick={() =>
                    setConfirmation({
                      title: "Remove this time off?", description: `${kinds[entry.kind]}, ${span(entry.start, entry.end, zone)}. Swaps you have already agreed stay as they are.`, action: "Remove",
                      run: async () => {
                        await request("DELETE", `/me/time-off/${entry.id}`);
                        await client.invalidateQueries({ queryKey: ["me", "time-off"] });
                        for (const key of ["oncall", "schedules"]) void client.invalidateQueries({ queryKey: [key] });
                      },
                    })
                  }
                >
                  <Trash2 />
                </Button>
              </div>
              {clashes.map(({ conflict, start, end }) => (
                <div key={conflict.scheduleId + start} className="mt-2 flex items-center gap-2.5 rounded-lg bg-caution-soft py-2 pr-2 pl-3 text-caution">
                  <CalendarX2 className="size-4 shrink-0" aria-hidden />
                  <p className="flex-1">On call for {schedules.get(conflict.scheduleId)?.name}, {span(start, end, zone)}</p>
                  <Button variant="outline" size="sm" className="text-foreground" onClick={() => onSwap({ scheduleId: conflict.scheduleId, start, end })}>Find cover</Button>
                </div>
              ))}
            </div>
          );
        })}
      </Panel>
      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
    </Section>
  );
}
