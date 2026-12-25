"use client";

import { Person } from "@/components/person";
import { Panel, Section } from "@/components/section";
import { RelativeTime, Time } from "@/components/time";
import { channelInfo } from "@/lib/channels";
import type { IncidentDetail } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Who has been paged, how, and whether it got through. */
export function Notifications({ incident }: { incident: IncidentDetail }) {
  const byPerson = [...Map.groupBy(incident.notifications, (n) => n.userId)].reverse();
  return (
    <Section title="Who was paged" note={`${byPerson.length}`}>
      <Panel className="divide-y">
        {byPerson.length === 0 && <p className="p-4 text-sm text-muted-foreground">Nobody yet.</p>}
        {byPerson.map(([userId, pages]) => (
          <div key={userId} className="px-4 py-3 text-sm">
            <Person id={userId} className="font-semibold" />
            <ul className="mt-1.5 grid gap-1">
              {pages.toReversed().slice(0, 5).map((page) => {
                const { label, icon: Icon } = channelInfo[page.channel];
                return (
                  <li key={page.id} className={cn("flex items-center gap-2 text-muted-foreground", page.status === "failed" && "text-alarm")} title={page.lastError ?? undefined}>
                    <Icon className="size-3.5 shrink-0" aria-hidden />
                    <span className="flex-1">{label}{page.status === "failed" && " failed"}</span>
                    <span className="text-xs">
                      {page.status === "sent" && <>sent <Time at={page.sentAt ?? page.sendAt} format="clock" /></>}
                      {(page.status === "pending" || page.status === "sending") && <RelativeTime at={page.sendAt} />}
                      {page.status === "cancelled" && "not needed"}
                      {page.status === "failed" && <Time at={page.sendAt} format="clock" />}
                    </span>
                  </li>
                );
              })}
            </ul>
            {pages.length > 5 && <p className="mt-1 text-xs text-muted-foreground">and {pages.length - 5} before that</p>}
          </div>
        ))}
      </Panel>
    </Section>
  );
}
