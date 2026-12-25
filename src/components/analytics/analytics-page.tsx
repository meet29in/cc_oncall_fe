"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { usePathname, useSearchParams } from "next/navigation";

import { PageHeader } from "@/components/page-header";
import { Empty, Panel } from "@/components/section";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { compareCount, comparePace, isPeriod, periods, rangesOf } from "@/lib/analytics";
import { useTeams } from "@/lib/directory";
import { useNow } from "@/lib/now";
import { queries } from "@/lib/queries";
import { MINUTE, day, length } from "@/lib/time";
import type { LoadReport, ResponseReport } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useDisplayZone } from "@/lib/zone";

import { Breakdown } from "./breakdown";
import { LoadTable, hours } from "./load-table";
import { Weekly } from "./weekly";

const allTeams = "all";

export function AnalyticsPage() {
  const { zone } = useDisplayZone();
  const now = useNow(10 * MINUTE);
  const teams = useTeams();
  const { period, teamId, show } = useChoice();
  const { range, before } = rangesOf(period, now, zone);

  const load = useQuery({ ...queries.load(range, teamId), placeholderData: keepPreviousData });
  const response = useQuery({ ...queries.response(range, teamId, zone), placeholderData: keepPreviousData });
  const earlier = useQuery({ ...queries.response(before, teamId, zone), placeholderData: keepPreviousData });
  const refreshing = load.isPlaceholderData || response.isPlaceholderData || earlier.isPlaceholderData;

  return (
    <>
      <PageHeader title="Analytics">How evenly being on call is shared, and how fast incidents are answered.</PageHeader>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Select value={period} onValueChange={(value) => show({ period: value })}>
          <SelectTrigger aria-label="Period" className="w-40 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>{Object.entries(periods).map(([id, { label }]) => <SelectItem key={id} value={id}>{label}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={teamId || allTeams} onValueChange={(value) => show({ team: value === allTeams ? "" : value })}>
          <SelectTrigger aria-label="Team" className="w-40 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={allTeams}>All teams</SelectItem>
            {[...teams.values()].map((team) => <SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground">{day(range.from, zone)} – {day(Date.parse(range.to) - 1, zone)}</span>
      </div>
      {load.data && response.data && earlier.data ? (
        <div className={cn("grid gap-8 transition-opacity", refreshing && "opacity-60")} aria-busy={refreshing}>
          <Figures load={load.data} response={response.data} earlier={earlier.data} before={{ from: before.from, label: periods[period].before }} />
          <LoadTable report={load.data} />
          {response.data.overall.incidents > 0 ? (
            <>
              <Weekly weekly={response.data.weekly} range={range} />
              <div className="grid items-start gap-8 xl:grid-cols-2">
                <Breakdown by="service" stats={response.data.byService} />
                <Breakdown by="person" stats={response.data.byUser} />
              </div>
            </>
          ) : (
            <Panel><Empty title="No incidents in this period">How fast they are answered shows up here once there are some.</Empty></Panel>
          )}
        </div>
      ) : (
        <div className="grid gap-8"><Skeleton className="h-28" /><Skeleton className="h-96" /><Skeleton className="h-64" /></div>
      )}
    </>
  );
}

/** What to look at. It is in the address, so a link shows someone else the same thing. */
function useChoice() {
  const pathname = usePathname();
  const params = useSearchParams();
  const teams = useTeams();
  const asked = params.get("period");
  const team = params.get("team") ?? "";
  const show = (next: { period?: string; team?: string }) => {
    const query = new URLSearchParams(params);
    for (const [name, value] of Object.entries(next)) {
      if (value) query.set(name, value);
      else query.delete(name);
    }
    window.history.replaceState(null, "", query.size > 0 ? `${pathname}?${query}` : pathname);
  };
  return { period: isPeriod(asked) ? asked : "4w", teamId: teams.has(team) ? team : "", show } as const;
}

const pace = (seconds: number | null) => (seconds === null ? "–" : length(seconds * 1000));
const share = (part: number, whole: number) => (part / whole).toLocaleString("en-GB", { style: "percent", maximumFractionDigits: part / whole < 0.01 ? 1 : 0 });

function Figures({ load, response, earlier, before }: { load: LoadReport; response: ResponseReport; earlier: ResponseReport; before: { from: string; label: string } }) {
  const { overall } = response;
  const pages = load.engineers.reduce((sum, e) => sum + e.pages, 0);
  const atNight = load.engineers.reduce((sum, e) => sum + e.nightPages, 0);
  // A period from before the records begin would make any trend look alarming.
  const comparable = response.since !== null && Date.parse(response.since) <= Date.parse(before.from);
  const acknowledge = comparable && comparePace(overall.mtta, earlier.overall.mtta);
  const resolve = comparable && comparePace(overall.mttr, earlier.overall.mttr);
  const open = overall.incidents - overall.resolved;
  return (
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
      <Figure label="Mean time to acknowledge" value={pace(overall.mtta)}>
        {acknowledge && `${acknowledge} ${before.label}. `}
        {overall.medianAcknowledge !== null && `Half took ${pace(overall.medianAcknowledge)} or less.`}
      </Figure>
      <Figure label="Mean time to resolve" value={pace(overall.mttr)}>
        {resolve && `${resolve} ${before.label}. `}
        {overall.medianResolve !== null && `Half took ${pace(overall.medianResolve)} or less.`}
      </Figure>
      <Figure label="Incidents" value={overall.incidents.toLocaleString("en-GB")}>
        {comparable && `${compareCount(overall.incidents, earlier.overall.incidents)} ${before.label}. `}
        {open > 0 ? `${open} still open.` : overall.incidents > 0 && "All of them are resolved."}
      </Figure>
      <Figure label="Pages at night" value={atNight.toLocaleString("en-GB")} className="lg:col-span-3">
        {pages > 0 ? `${share(atNight, pages)} of all ${pages.toLocaleString("en-GB")}, ` : "None at any other time either, "}
        counting 22:00 to 07:00 where each person lives.
      </Figure>
      <Figure label="Time with nobody on call" value={hours(load.uncoveredHours)} className="sm:max-lg:col-span-2 lg:col-span-3">
        {load.uncoveredHours > 0 ? `${share(load.uncoveredHours, load.scheduledHours)} of the ${hours(load.scheduledHours)} there was to cover.` : "Every schedule was covered throughout."}
      </Figure>
    </dl>
  );
}

function Figure({ label, value, className = "lg:col-span-2", children }: { label: string; value: string; className?: string; children: React.ReactNode }) {
  return (
    <Panel className={cn("px-4 py-3.5", className)}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd>
        <span className="block text-[1.625rem] leading-snug font-semibold tracking-tight proportional-nums">{value}</span>
        <span className="mt-1 block text-sm text-muted-foreground">{children}</span>
      </dd>
    </Panel>
  );
}
