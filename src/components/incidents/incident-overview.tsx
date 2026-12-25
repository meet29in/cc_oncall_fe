"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { Panel } from "@/components/section";
import { queries } from "@/lib/queries";

/** What the wide layout shows before an incident is chosen. */
export function IncidentOverview() {
  const { data } = useQuery(queries.incidents({ status: "triggered,acknowledged" }));
  if (!data) return null;
  const waiting = data.filter((i) => i.status === "triggered");
  return (
    <Panel className="mt-[3.25rem] grid min-h-64 place-content-center gap-1.5 p-8 text-center">
      <p className="text-lg font-semibold">
        {waiting.length === 0 ? "Every incident has someone on it" : `${waiting.length} ${waiting.length === 1 ? "incident has" : "incidents have"} nobody yet`}
      </p>
      <p className="text-muted-foreground">
        {waiting.length > 0
          ? <>Start with <Link href={`/incidents/${waiting[0].id}`} className="link text-foreground">{waiting[0].title}</Link>.</>
          : "Choose one from the list to see what has happened so far."}
      </p>
    </Panel>
  );
}
