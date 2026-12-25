"use client";

import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import Link from "next/link";

import { Empty, Panel, Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { useSchedules, useSession, useTeams } from "@/lib/directory";
import { optional, queries } from "@/lib/queries";
import { cn } from "@/lib/utils";

/** What is left to do before an alert can page anyone. It goes away for good once a service is connected. */
export function GettingStarted() {
  const { isAdmin, canRespond, canConfigure } = useSession();
  const teams = useTeams();
  const schedules = useSchedules();
  const { data: services } = useQuery(optional(queries.services));
  const waiting = !!services && !services.some((service) => service.active);
  const { data: policies } = useQuery({ ...optional(queries.policies), enabled: waiting });
  if (!waiting) return null;
  if (!canRespond) {
    return schedules.size === 0 && <Panel className="mt-8"><Empty title="No schedules yet">They appear here once a team has set one up.</Empty></Panel>;
  }

  const inATeam = [...teams.keys()].some(canConfigure);
  const steps = [
    { title: "Add a team", detail: "Teams own everything else. Put the people in it who will share the work.", href: "/teams", done: teams.size > 0, allowed: isAdmin, otherwise: "Ask an admin to do this." },
    { title: "Build a schedule", detail: "Who is on call, and when they hand over.", href: "/schedules/new", done: schedules.size > 0, allowed: inATeam },
    { title: "Write an escalation policy", detail: "Who is paged first, and who is next if nobody answers.", href: "/escalation-policies/new", done: !!policies?.length, allowed: inATeam },
    { title: "Connect a service", detail: "Gives your monitoring an address to send alerts to.", href: "/services", done: false, allowed: inATeam },
  ];
  const next = steps.findIndex((step) => !step.done);
  return (
    <Section title="Get ready for the first alert" note={`${steps.filter((step) => step.done).length} of ${steps.length} done`} className="mt-8 max-w-3xl">
      <Panel>
        <ol className="divide-y">
          {steps.map(({ title, detail, href, done, allowed, otherwise = "Someone in a team has to do this." }, i) => (
            <li key={title} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <span
                aria-hidden
                className={cn("grid size-7 shrink-0 place-content-center rounded-full border text-sm font-semibold", done && "border-clear bg-clear-soft text-clear", i === next && "border-primary bg-primary text-primary-foreground")}
              >
                {done ? <Check className="size-4" /> : i + 1}
              </span>
              <div className="min-w-0 flex-1 basis-60">
                <p className={cn("font-semibold", done && "font-normal text-muted-foreground")}>{title}{done && <span className="sr-only">, done</span>}</p>
                {!done && <p className="text-sm text-muted-foreground">{i === next && !allowed ? otherwise : detail}</p>}
              </div>
              {i === next && allowed && <Button size="lg" asChild><Link href={href}>{title}</Link></Button>}
            </li>
          ))}
        </ol>
      </Panel>
    </Section>
  );
}

/** Where to begin when there is no team yet to own a schedule, a policy or a service. */
export function AddTeamFirst() {
  const { isAdmin } = useSession();
  const teams = useTeams();
  if (teams.size > 0 || !isAdmin) return null;
  return <Button variant="outline" asChild><Link href="/teams">Add a team first</Link></Button>;
}
