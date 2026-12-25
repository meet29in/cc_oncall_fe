"use client";

import { useQuery } from "@tanstack/react-query";

import { Panel, Section } from "@/components/section";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useUsers } from "@/lib/directory";
import { optional, queries } from "@/lib/queries";
import { length } from "@/lib/time";
import type { ResponseStats } from "@/lib/types";

const pace = (seconds: number | null) => (seconds === null ? "–" : length(seconds * 1000));

/** Mean times for each service, or for each person who acknowledged something. */
export function Breakdown({ by, stats }: { by: "service" | "person"; stats: ResponseStats[] }) {
  const users = useUsers();
  const { data: services } = useQuery(optional(queries.services));
  const nameOf = (id: string) => (by === "person" ? users.get(id)?.name ?? "Someone who has left" : services?.find((s) => s.id === id)?.name ?? "A deleted service");
  const rows = stats.toSorted((a, b) => b.incidents - a.incidents);
  return (
    <Section title={by === "service" ? "By service" : "By who acknowledged"} note="Mean time to">
      <Panel className="px-2 py-1">
        <Table className="max-sm:[&_td]:px-1.5 max-sm:[&_th]:px-1.5">
          <TableHeader>
            <TableRow>
              <TableHead>{by === "service" ? "Service" : "Person"}</TableHead>
              <TableHead className="text-right">Incidents</TableHead>
              <TableHead className="text-right">Acknowledge</TableHead>
              <TableHead className="text-right">Resolve</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.key}>
                <TableCell className="whitespace-normal">{nameOf(row.key)}</TableCell>
                <TableCell className="text-right">{row.incidents}</TableCell>
                <TableCell className="text-right">{pace(row.mtta)}</TableCell>
                <TableCell className="text-right">{pace(row.mttr)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>
    </Section>
  );
}
