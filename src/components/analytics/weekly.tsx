"use client";

import { ChartLine, Table2 } from "lucide-react";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis, type DotItemDotProps, type TooltipContentProps } from "recharts";

import { Panel, Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { durationTicks, weeksIn } from "@/lib/analytics";
import type { Range } from "@/lib/queries";
import { inZone, length } from "@/lib/time";
import type { ResponseStats } from "@/lib/types";
import { useDisplayZone } from "@/lib/zone";

interface Week extends Pick<ResponseStats, "incidents" | "mtta" | "mttr" | "medianAcknowledge" | "medianResolve"> {
  monday: string;
  /** "7 Dec" */
  label: string;
  /** "7 – 13 Dec", or fewer days where the period starts or ends in between. */
  days: string;
}

const quiet = { incidents: 0, mtta: null, mttr: null, medianAcknowledge: null, medianResolve: null };
const pace = (seconds: number | null) => (seconds === null ? "–" : length(seconds * 1000));
/** Axis labels would otherwise wrap at their spaces. */
const unbroken = (text: string) => text.replaceAll(" ", "\u00a0");

function toWeeks(weekly: ResponseStats[], range: Range, zone: string): Week[] {
  const byMonday = new Map(weekly.map((stats) => [stats.key, stats]));
  return weeksIn(range, zone).map((monday) => {
    const start = inZone(range.from, zone).startOf("week").set({ year: +monday.slice(0, 4), month: +monday.slice(5, 7), day: +monday.slice(8) });
    const first = start.toMillis() < Date.parse(range.from) ? inZone(range.from, zone) : start;
    const last = inZone(Math.min(start.plus({ weeks: 1 }).toMillis(), Date.parse(range.to)) - 1, zone);
    const days = first.hasSame(last, "day") ? last.toFormat("d LLL") : `${first.toFormat(first.hasSame(last, "month") ? "d" : "d LLL")} – ${last.toFormat("d LLL")}`;
    return { ...(byMonday.get(monday) ?? quiet), monday, label: start.toFormat("d LLL"), days };
  });
}

/** Three charts over the same weeks. Pointing at a week in one of them shows it in all three. */
export function Weekly({ weekly, range }: { weekly: ResponseStats[]; range: Range }) {
  const { zone } = useDisplayZone();
  const [asTable, setAsTable] = useState(false);
  const weeks = toWeeks(weekly, range, zone);
  return (
    <Section
      title="Week by week" note="By when each incident began"
      actions={<Button variant="outline" className="bg-card" onClick={() => setAsTable(!asTable)}>{asTable ? <><ChartLine /> Show charts</> : <><Table2 /> Show table</>}</Button>}
    >
      {asTable ? <WeekTable weeks={weeks} /> : (
        <div className="grid gap-3 lg:grid-cols-3">
          <Panel className="p-4">
            <h3 className="mb-3 text-sm font-semibold">Incidents</h3>
            <BarChart {...frame} data={weeks} title="Incidents each week">
              {grid}
              <XAxis {...weekAxis} />
              <YAxis {...axis} width={32} allowDecimals={false} />
              <Tooltip {...tooltip} cursor={{ fill: "var(--muted)", stroke: "none" }} content={(props) => <Readout {...props} show={(week) => [`${week.incidents}`, week.incidents === 1 ? "incident" : "incidents"]} />} />
              <Bar dataKey="incidents" fill="var(--primary)" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </Panel>
          <PaceChart title="Mean time to acknowledge" weeks={weeks} mean="mtta" median="medianAcknowledge" />
          <PaceChart title="Mean time to resolve" weeks={weeks} mean="mttr" median="medianResolve" />
        </div>
      )}
    </Section>
  );
}

const frame = { responsive: true, syncId: "weeks", style: { width: "100%", height: 200 }, margin: { top: 6, right: 10, bottom: 0, left: 0 } };
const axis = { tickLine: false, axisLine: false, tick: { fill: "var(--muted-foreground)", fontSize: 12 } };
const tooltip = { filterNull: false, isAnimationActive: false, wrapperStyle: { zIndex: 10 } };
const grid = <CartesianGrid vertical={false} stroke="var(--border)" />;
const weekAxis = { ...axis, dataKey: "label", axisLine: { stroke: "var(--border)" }, interval: "equidistantPreserveStart", minTickGap: 14, tickMargin: 6 } as const;

function PaceChart({ title, weeks, mean, median }: { title: string; weeks: Week[]; mean: "mtta" | "mttr"; median: "medianAcknowledge" | "medianResolve" }) {
  const ticks = durationTicks(Math.max(...weeks.map((week) => week[mean] ?? 0)));
  // A line needs two weeks in a row, so one on its own is a dot. So is each of a few.
  const dot = ({ cx, cy, index }: DotItemDotProps) => {
    const alone = !weeks[index - 1]?.[mean] && !weeks[index + 1]?.[mean];
    if (weeks[index][mean] === null || (weeks.length > 14 && !alone)) return <g key={index} />;
    return <circle key={index} cx={cx} cy={cy} r={4} fill="var(--primary)" stroke="var(--card)" strokeWidth={2} />;
  };
  return (
    <Panel className="p-4">
      <h3 className="mb-3 text-sm font-semibold">{title}</h3>
      <LineChart {...frame} data={weeks} title={`${title} each week`}>
        {grid}
        <XAxis {...weekAxis} padding={{ left: 20, right: 20 }} />
        <YAxis {...axis} width={68} ticks={ticks} domain={[0, ticks.at(-1)!]} tickFormatter={(seconds: number) => (seconds === 0 ? "0" : unbroken(length(seconds * 1000)))} />
        <Tooltip
          {...tooltip} cursor={{ stroke: "var(--muted-foreground)" }}
          content={(props) => <Readout {...props} show={(week) => (week[mean] === null ? ["–", "no incidents"] : [pace(week[mean]), `mean, ${pace(week[median])} median`])} />}
        />
        <Line dataKey={mean} type="linear" stroke="var(--primary)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" dot={dot} activeDot={{ r: 5, stroke: "var(--card)", strokeWidth: 2, fill: "var(--primary)" }} isAnimationActive={false} />
      </LineChart>
    </Panel>
  );
}

function Readout({ active, payload, show }: Pick<TooltipContentProps, "active" | "payload"> & { show: (week: Week) => [value: string, label: string] }) {
  const week: Week | undefined = payload?.[0]?.payload;
  if (!active || !week) return null;
  const [value, label] = show(week);
  return (
    <div className="max-w-48 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <p className="text-muted-foreground">{week.days}</p>
      <p><span className="text-sm font-semibold">{value}</span> {label}</p>
    </div>
  );
}

function WeekTable({ weeks }: { weeks: Week[] }) {
  return (
    <Panel className="px-2 py-1">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Week</TableHead>
            <TableHead className="text-right">Incidents</TableHead>
            <TableHead className="text-right">Mean time to acknowledge</TableHead>
            <TableHead className="text-right">Median</TableHead>
            <TableHead className="text-right">Mean time to resolve</TableHead>
            <TableHead className="text-right">Median</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {weeks.map((week) => (
            <TableRow key={week.monday}>
              <TableCell>{week.days}</TableCell>
              <TableCell className="text-right">{week.incidents}</TableCell>
              <TableCell className="text-right">{pace(week.mtta)}</TableCell>
              <TableCell className="text-right text-muted-foreground">{pace(week.medianAcknowledge)}</TableCell>
              <TableCell className="text-right">{pace(week.mttr)}</TableCell>
              <TableCell className="text-right text-muted-foreground">{pace(week.medianResolve)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Panel>
  );
}
