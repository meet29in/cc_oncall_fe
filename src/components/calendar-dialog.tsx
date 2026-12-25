"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { toast } from "sonner";

import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { request } from "@/lib/api";
import { optional, queries } from "@/lib/queries";
import type { CalendarFeed } from "@/lib/types";

/** Which calendar to subscribe to: one schedule's, or your own shifts if `scheduleId` is null. */
export interface CalendarSubject {
  scheduleId: string | null;
  name: string;
}

export function CalendarDialog({ subject, onClose }: { subject: CalendarSubject | null; onClose: () => void }) {
  return (
    <Dialog open={subject !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">{subject && <Subscription {...subject} />}</DialogContent>
    </Dialog>
  );
}

function Subscription({ scheduleId, name }: CalendarSubject) {
  const client = useQueryClient();
  const { queryKey } = queries.calendarFeeds;
  const { data: feeds, error } = useQuery(optional(queries.calendarFeeds));
  const feed = feeds?.find((f) => f.scheduleId === scheduleId);
  const create = useMutation({
    mutationFn: (replace: boolean) => request<CalendarFeed>("POST", "/me/calendar-feeds", { scheduleId, replace }),
    onSuccess: async (_, replace) => {
      await client.invalidateQueries({ queryKey });
      if (replace) toast.success("The old address no longer works. Use the new one in your calendars.");
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => request("DELETE", `/me/calendar-feeds/${id}`),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey });
      toast.success("The address no longer works. Calendars that used it will stop updating.");
    },
  });
  const webcal = feed?.url.replace(/^https?:/, "webcal:") ?? "";

  return (
    <>
      <DialogHeader>
        <DialogTitle>Add {name} to your calendar</DialogTitle>
        <DialogDescription>Your calendar follows this address, so swaps and overrides show up by themselves.</DialogDescription>
      </DialogHeader>
      {!feeds && !error && <Skeleton className="h-24" />}
      {!feeds && error && <p role="alert" className="text-sm text-alarm">{error.message}</p>}
      {feeds && !feed && (
        <div>
          <Button onClick={() => create.mutate(false)} disabled={create.isPending}>Create a private address</Button>
        </div>
      )}
      {feed && (
        <div className="grid min-w-0 gap-4">
          <div className="flex gap-2">
            <Input readOnly value={feed.url} aria-label="Calendar address" onFocus={(event) => event.currentTarget.select()} className="font-mono text-xs" />
            <CopyButton text={feed.url} label="Copy" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild><a href={webcal}>Apple or desktop calendar</a></Button>
            <Button variant="outline" asChild>
              <a href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`} target="_blank" rel="noreferrer">Google Calendar <ExternalLink /></a>
            </Button>
            <Button variant="outline" asChild>
              <a href={`https://outlook.office.com/calendar/0/addfromweb?url=${encodeURIComponent(feed.url)}&name=${encodeURIComponent(name)}`} target="_blank" rel="noreferrer">
                Outlook <ExternalLink />
              </a>
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Anyone with this address can see these shifts, so keep it to yourself. Google can take up to a day to pick up changes. Outlook and Apple are
            usually quicker.
          </p>
          <div className="-mx-4 -mb-4 flex flex-wrap justify-end gap-2 rounded-b-xl border-t bg-muted/50 p-4">
            <Button variant="outline" disabled={create.isPending} onClick={() => create.mutate(true)}>Replace the address</Button>
            <Button variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate(feed.id)}>Stop sharing</Button>
          </div>
        </div>
      )}
    </>
  );
}
