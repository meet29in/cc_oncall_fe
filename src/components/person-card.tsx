"use client";

import { Mail, MessageSquare, Phone } from "lucide-react";

import { Avatar } from "@/components/person";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useUsers } from "@/lib/directory";
import { useNow } from "@/lib/now";
import { clock, zoneCity } from "@/lib/time";
import { cn } from "@/lib/utils";

/** Someone's name, which opens how to reach them and what time it is where they are. */
export function PersonCard({ id, className }: { id: string; className?: string }) {
  const user = useUsers().get(id);
  const now = useNow();
  if (!user) return <span className={className}>Someone who has left</span>;
  return (
    <Popover>
      <PopoverTrigger className={cn("inline-flex max-w-full min-w-0 items-center gap-2 rounded-md text-left outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50", className)}>
        <Avatar user={user} />
        <span className="truncate font-semibold">{user.name}</span>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72">
        <div className="flex items-center gap-3">
          <Avatar user={user} size="lg" />
          <div className="min-w-0">
            <p className="truncate font-semibold">{user.name}</p>
            <p className="text-sm text-muted-foreground">
              {clock(now, user.timezone)} in {zoneCity(user.timezone)}
            </p>
          </div>
        </div>
        <ul className="-mx-1 mt-1 text-sm">
          {user.phone && <Contact icon={Phone} href={`tel:${user.phone}`} label="Call">{user.phone}</Contact>}
          <Contact icon={Mail} href={`mailto:${user.email}`} label="Email">{user.email}</Contact>
          {user.slackUserId && <Contact icon={MessageSquare} label="Slack member ID">{user.slackUserId}</Contact>}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function Contact({ icon: Icon, href, label, children }: { icon: typeof Phone; href?: string; label: string; children: string }) {
  const content = (
    <>
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="sr-only">{label}</span>
      <span className="truncate">{children}</span>
    </>
  );
  const row = "flex h-9 items-center gap-2.5 rounded-md px-1";
  return <li>{href ? <a href={href} className={cn(row, "hover:bg-accent")}>{content}</a> : <span className={row}>{content}</span>}</li>;
}
