"use client";

import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useDeferredValue, useState } from "react";

import { Avatar } from "@/components/person";
import { Empty, Panel } from "@/components/section";
import { RelativeTime } from "@/components/time";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { pathOf, request } from "@/lib/api";
import { useSession, useTeams, useUsers } from "@/lib/directory";
import { optional, queries } from "@/lib/queries";
import { day, length } from "@/lib/time";
import type { Incident } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useDisplayZone } from "@/lib/zone";

import { SeverityMark, statuses } from "./status";
import { useIncidentAction } from "./use-incident-action";

const everyTeam = "all";
const pageSize = 50;

type Tab = "open" | "mine" | "resolved";

/** Every incident, the ones nobody has yet at the top. */
export function IncidentList() {
  const teams = useTeams();
  const [tab, setTab] = useState<Tab>("open");
  const [teamId, setTeamId] = useState(everyTeam);
  const [search, setSearch] = useState("");
  const filter = {
    status: tab === "resolved" ? "resolved" : "triggered,acknowledged",
    mine: tab === "mine" || undefined,
    teamId: teamId === everyTeam ? undefined : teamId,
    q: useDeferredValue(search.trim()) || undefined,
    limit: pageSize,
  };
  const { data, isPending, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ["incidents", "list", filter],
    queryFn: ({ pageParam }) => request<Incident[]>("GET", pathOf(["incidents", { ...filter, before: pageParam }])),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.length === pageSize ? last[last.length - 1].number : undefined),
    placeholderData: keepPreviousData,
  });
  const incidents = data?.pages.flat() ?? [];
  const groups = [
    { title: "Nobody has these yet", incidents: incidents.filter((i) => i.status === "triggered") },
    { title: "Being worked on", incidents: incidents.filter((i) => i.status === "acknowledged") },
    { title: "Resolved", incidents: incidents.filter((i) => i.status === "resolved") },
  ].filter((group) => group.incidents.length > 0);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-[1.625rem] leading-tight font-bold tracking-tight">Incidents</h1>
        <ToggleGroup type="single" variant="outline" spacing={0} className="bg-card" aria-label="Which incidents" value={tab} onValueChange={(next) => next && setTab(next as Tab)}>
          <ToggleGroupItem value="open">Open</ToggleGroupItem>
          <ToggleGroupItem value="mine">Mine</ToggleGroupItem>
          <ToggleGroupItem value="resolved">Resolved</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="mb-4 flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" aria-hidden />
          <Input type="search" aria-label="Search incidents" placeholder="Title or number" className="bg-card pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={teamId} onValueChange={setTeamId}>
          <SelectTrigger aria-label="Team" className="w-36 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={everyTeam}>Every team</SelectItem>
            {[...teams.values()].map((team) => <SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isPending && <Skeleton className="h-96" />}
      {!isPending && groups.length === 0 && (
        <Panel>
          <Empty title={filter.q || filter.teamId ? "No incidents match" : { open: "Nothing is on fire", mine: "Nothing open needs you", resolved: "No incidents yet" }[tab]}>
            {tab !== "resolved" && !filter.q && "New incidents appear here by themselves."}
          </Empty>
        </Panel>
      )}
      <div className="grid gap-5 *:min-w-0">
        {groups.map((group) => (
          <section key={group.title} aria-label={group.title}>
            <h2 className="mb-2 text-sm text-muted-foreground">{group.title}{group.title !== "Resolved" && ` (${group.incidents.length})`}</h2>
            <Panel className="divide-y overflow-hidden">{group.incidents.map((incident) => <Row key={incident.id} incident={incident} />)}</Panel>
          </section>
        ))}
      </div>
      {hasNextPage && (
        <div className="mt-3 text-center"><Button variant="ghost" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>Show older</Button></div>
      )}
    </div>
  );
}

function Row({ incident }: { incident: Incident }) {
  const selected = useParams().id === incident.id;
  const { canRespond } = useSession();
  const users = useUsers();
  const { zone } = useDisplayZone();
  const { data: services } = useQuery(optional(queries.services));
  const act = useIncidentAction(incident.id);
  const service = services?.find((s) => s.id === incident.serviceId);
  const holder = users.get(incident.resolvedBy ?? incident.acknowledgedBy ?? "");
  return (
    <div className={cn("relative flex items-center gap-3 py-2.5 pr-3 pl-4 hover:bg-accent/60", selected && "bg-accent hover:bg-accent")}>
      <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1", statuses[incident.status].fill)} />
      <div className="min-w-0 flex-1">
        {/* The whole row is the link. */}
        <Link href={`/incidents/${incident.id}`} aria-current={selected ? "page" : undefined} className="block truncate font-semibold outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset">
          {incident.title}
        </Link>
        <p className="mt-0.5 flex items-center gap-2 text-xs whitespace-nowrap text-muted-foreground">
          <SeverityMark severity={incident.severity} showLabel={false} />
          <span className="truncate">{service?.name}</span>
          <span>#{incident.number}</span>
          <span className="ml-auto">
            {incident.resolvedAt ? `${day(incident.triggeredAt, zone)}, took ${length(Date.parse(incident.resolvedAt) - Date.parse(incident.triggeredAt))}` : <RelativeTime at={incident.triggeredAt} />}
          </span>
        </p>
      </div>
      {incident.status === "triggered" ? canRespond && (
        <Button size="sm" className="relative z-10" disabled={act.isPending} onClick={() => act.mutate("acknowledge")}>
          Acknowledge<span className="sr-only"> {incident.title}</span>
        </Button>
      ) : holder && (
        <span title={holder.name}><Avatar user={holder} /><span className="sr-only">{holder.name}</span></span>
      )}
    </div>
  );
}
