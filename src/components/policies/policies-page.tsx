"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Plus, RotateCcw } from "lucide-react";
import Link from "next/link";
import { Fragment } from "react";

import { AddTeamFirst } from "@/components/home/getting-started";
import { PageHeader } from "@/components/page-header";
import { Empty, Panel, Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession, useTeams } from "@/lib/directory";
import { queries } from "@/lib/queries";
import { MINUTE, length } from "@/lib/time";
import type { EscalationPolicy } from "@/lib/types";

import { TargetName } from "./target";

export function PoliciesPage() {
  const { data: policies } = useQuery(queries.policies);
  const teams = useTeams();
  const { canConfigure } = useSession();
  const create = [...teams.keys()].some(canConfigure) && (
    <Button size="lg" asChild><Link href="/escalation-policies/new"><Plus /> New policy</Link></Button>
  );
  const byTeam = policies && [...teams.values()].map((team) => ({ team, policies: policies.filter((p) => p.teamId === team.id) })).filter((g) => g.policies.length > 0);
  return (
    <>
      <PageHeader title="Escalation policies" actions={create}>Who is paged about an incident, in what order, until someone answers.</PageHeader>
      {!byTeam && <Skeleton className="h-96" />}
      {byTeam?.length === 0 && <Panel><Empty title="No escalation policies yet" action={create || <AddTeamFirst />}>A service needs one before its alerts can page anyone.</Empty></Panel>}
      <div className="grid gap-8">
        {byTeam?.map(({ team, policies }) => (
          <Section key={team.id} title={team.name}>
            <Panel className="divide-y">{policies.map((policy) => <Row key={policy.id} policy={policy} />)}</Panel>
          </Section>
        ))}
      </div>
    </>
  );
}

function Row({ policy }: { policy: EscalationPolicy }) {
  const { data: services } = useQuery(queries.services);
  const using = services?.filter((service) => service.active && service.escalationPolicyId === policy.id).map((service) => service.name) ?? [];
  return (
    <div className="px-4 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6">
        <h3 className="font-semibold"><Link href={`/escalation-policies/${policy.id}`} className="hover:underline">{policy.name}</Link></h3>
        <p className="text-sm text-muted-foreground">{using.length > 0 ? `Used by ${using.join(", ")}` : "Not used by any service"}</p>
      </div>
      {policy.description && <p className="text-sm text-muted-foreground">{policy.description}</p>}
      <ol className="mt-3 flex flex-wrap items-stretch gap-2 text-sm">
        {policy.steps.map((step, i) => (
          <Fragment key={i}>
            <li className="grid content-center gap-1 rounded-lg border px-3 py-2">
              {step.targets.map((target) => <TargetName key={target.type + target.id} target={target} />)}
            </li>
            {i < policy.steps.length - 1 && (
              <li className="grid place-content-center justify-items-center text-xs text-muted-foreground">
                <span className="sr-only">then after </span>{length(step.waitMinutes * MINUTE)}<ArrowRight className="size-4" aria-hidden />
              </li>
            )}
          </Fragment>
        ))}
        {policy.repeatCount > 0 && (
          <li className="flex items-center gap-1.5 pl-1 text-xs text-muted-foreground"><RotateCcw className="size-3.5" aria-hidden /> repeats {policy.repeatCount === 1 ? "once" : `${policy.repeatCount} times`}</li>
        )}
      </ol>
    </div>
  );
}
