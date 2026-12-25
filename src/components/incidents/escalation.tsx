"use client";

import { Check, RotateCcw } from "lucide-react";

import { TargetName } from "@/components/policies/target";
import { Panel, Section } from "@/components/section";
import { useNow } from "@/lib/now";
import { length } from "@/lib/time";
import type { Incident } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The chain as it stood when the incident began, and how far along it is. */
export function Escalation({ incident }: { incident: Incident }) {
  const { escalation, step, loop, status, nextEscalationAt } = incident;
  const now = useNow(1000);
  const left = nextEscalationAt ? Math.max(0, Date.parse(nextEscalationAt) - now) : null;
  const running = status === "triggered" && left !== null;
  const lastRound = loop >= escalation.repeatCount;
  const soon = left !== null && left < 1000 ? "now" : `in ${length(left ?? 0)}`;

  const summary = {
    resolved: "Finished. The incident is resolved.",
    acknowledged: "Stopped. Someone is on it.",
    triggered: !running ? "It has run out. Nobody else will be paged unless you start it again."
      : step < escalation.steps.length ? `Step ${step + 1} is paged ${soon}.`
        : lastRound ? `It runs out ${soon}.` : `It starts again ${soon}.`,
  }[status];

  return (
    <Section title="Escalation" note={escalation.policyName}>
      <Panel className="p-4">
        <p className={cn("text-sm", status === "triggered" ? "font-semibold" : "text-muted-foreground")}>{summary}</p>
        <ol className="mt-3">
          {escalation.steps.map((s, i) => {
            const paged = i < step;
            const next = running && i === step;
            return (
              <li key={i} className="relative flex gap-3 pb-4 last:pb-0">
                {i < escalation.steps.length - 1 && <span aria-hidden className={cn("absolute top-6 bottom-0 left-3 w-px bg-border", paged && "bg-foreground/50")} />}
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full border bg-card text-xs font-semibold text-muted-foreground",
                    paged && "border-foreground/60 bg-foreground/60 text-background",
                    next && "border-alarm text-alarm",
                  )}
                >
                  {paged ? <Check className="size-3.5" aria-hidden /> : i + 1}
                  <span className="sr-only">{paged ? `Step ${i + 1}, paged` : `Step ${i + 1}`}</span>
                </span>
                <div className="min-w-0 pt-0.5 text-sm">
                  <ul className="grid gap-1">{s.targets.map((target) => <li key={target.type + target.id}><TargetName target={target} /></li>)}</ul>
                  <p className="mt-0.5 text-xs text-muted-foreground">then waits {length(s.waitMinutes * 60_000)}</p>
                </div>
              </li>
            );
          })}
        </ol>
        {escalation.repeatCount > 0 && (
          <p className="mt-3 flex items-center gap-1.5 border-t pt-3 text-xs text-muted-foreground">
            <RotateCcw className="size-3.5" aria-hidden />
            Repeats {escalation.repeatCount === 1 ? "once" : `${escalation.repeatCount} times`} if nobody answers{loop > 0 && `. This is repeat ${loop}`}.
          </p>
        )}
      </Panel>
    </Section>
  );
}
