"use client";

import { Empty, Panel, Section } from "@/components/section";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { fairness, hourKinds, type Fairness } from "@/lib/analytics";
import { useUsers } from "@/lib/directory";
import type { EngineerLoad, LoadReport } from "@/lib/types";
import { cn } from "@/lib/utils";

/** "508 h", with a decimal only where rounding would hide a gap. */
export const hours = (h: number) => `${h.toLocaleString("en-GB", { maximumFractionDigits: h > 0 && h < 10 ? 1 : 0 })} h`;

const whole = (n: number) => n.toLocaleString("en-GB", { maximumFractionDigits: 0 });
const cell = "py-1.5 pr-4 text-right";
/** Columns that a narrow screen has no room for. The same numbers are then under the bar. */
const wide = "hidden @3xl:table-cell";

/**
 * Hours per person, longest first. Off hours and weekends come first in every bar, so
 * they line up on the left where they can be compared by eye.
 */
export function LoadTable({ report }: { report: LoadReport }) {
  const users = useUsers();
  const summary = fairness(report.engineers);
  const rows = report.engineers.filter((e) => e.totalHours > 0 || e.pages > 0);
  const nameOf = (id: string) => users.get(id)?.name ?? "Someone who has left";
  return (
    <Section title="Hours on call">
      {!summary ? <Panel><Empty title="Nobody was on call in this period" /></Panel> : (
        <Panel className="@container">
          <p className="max-w-[80ch] px-4 pt-3.5 pb-1 text-pretty">{takeaway(summary, nameOf)}</p>
          <table className="w-full text-sm">
            <caption className="sr-only">Hours on call and pages for each person, most hours first</caption>
            <thead className="text-left align-bottom text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="py-2 pr-3 pl-4 font-normal">Person</th>
                <td className={cn(wide, "w-2/5")} />
                <th scope="col" className={cn(cell, "pl-4 font-normal")}>Total</th>
                {hourKinds.map(({ key, label, color }) => (
                  <th key={key} scope="col" className={cn(cell, wide, "font-normal whitespace-nowrap")}>
                    <span aria-hidden className={cn("mr-1.5 inline-block size-2.5 rounded-[2px]", color)} />{label}
                  </th>
                ))}
                <th scope="col" className={cn(cell, "font-normal")}>Pages</th>
                <th scope="col" className={cn(cell, "font-normal whitespace-nowrap")}>At night</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((load) => (
                <tr key={load.userId}>
                  <th scope="row" className="py-1.5 pr-3 pl-4 text-left font-normal">
                    <span className="whitespace-nowrap">{nameOf(load.userId)}</span>
                    <div className="mt-1 mb-0.5 @3xl:hidden">
                      <Bar load={load} name={nameOf(load.userId)} most={summary.most.totalHours} />
                      <span className="mt-1 block text-xs text-muted-foreground">{hourKinds.map(({ key, label }) => `${whole(load[key])} ${label.toLowerCase()}`).join(", ")}</span>
                    </div>
                  </th>
                  <td className={cn(wide, "relative")}>
                    <Bar load={load} name={nameOf(load.userId)} most={summary.most.totalHours} />
                    <AverageLine summary={summary} />
                  </td>
                  <td className={cn(cell, "pl-4 font-semibold whitespace-nowrap max-@3xl:align-top")}>{hours(load.totalHours)}</td>
                  {hourKinds.map(({ key }) => <td key={key} className={cn(cell, wide)}>{hours(load[key])}</td>)}
                  <td className={cn(cell, "max-@3xl:align-top")}>{load.pages}</td>
                  <td className={cn(cell, "max-@3xl:align-top")}>{load.nightPages}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t text-muted-foreground">
              <tr>
                <th scope="row" className="py-2 pr-3 pl-4 text-left font-normal whitespace-nowrap">Average</th>
                <td className={cn(wide, "relative")}><AverageLine summary={summary} /></td>
                <td className={cn(cell, "font-semibold whitespace-nowrap")}>{hours(summary.average.totalHours)}</td>
                {hourKinds.map(({ key }) => <td key={key} className={cn(cell, wide)}>{hours(summary.average[key])}</td>)}
                <td className={cell}>{whole(summary.average.pages)}</td>
                <td className={cell}>{whole(summary.average.nightPages)}</td>
              </tr>
            </tfoot>
          </table>
          <p className="border-t px-4 py-3 text-xs text-muted-foreground">
            Business hours are Monday to Friday, 09:00 to 17:00 where each person lives. Being on call for two schedules at once counts once. The average leaves out anyone who was never on call.
          </p>
        </Panel>
      )}
    </Section>
  );
}

function takeaway({ people, average, most, ratio, unsocial }: Fairness, nameOf: (id: string) => string): string {
  const outside = `${Math.round(unsocial * 100)}% of all hours on call were off hours or weekends.`;
  if (people === 1) return `Only ${nameOf(most.userId)} was on call. ${outside}`;
  if (ratio < 1.15) return `Hours are shared evenly: nobody was more than 15% above the average of ${hours(average.totalHours)}. ${outside}`;
  return `${nameOf(most.userId)} was on call the most: ${hours(most.totalHours)}, or ${ratio.toFixed(1)} times the average. ${outside}`;
}

function Bar({ load, name, most }: { load: EngineerLoad; name: string; most: number }) {
  const parts = hourKinds.filter(({ key }) => load[key] > 0);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div aria-hidden className="flex h-6 items-center">
          {parts.map(({ key, color }) => (
            <span key={key} className={cn("h-3.5 min-w-1 border-r-2 border-card last:rounded-r-[4px] last:border-r-0", color)} style={{ width: `${(load[key] / most) * 100}%` }} />
          ))}
        </div>
      </TooltipTrigger>
      <TooltipContent className="block border bg-popover text-popover-foreground shadow-md [&_svg]:hidden!">
        <p className="mb-1 text-muted-foreground">{name}</p>
        {parts.map(({ key, label, color }) => (
          <p key={key} className="flex items-center gap-2">
            <span className={cn("h-0.5 w-3 rounded-full", color)} />
            <span className="min-w-10 text-right font-semibold">{hours(load[key])}</span>
            <span>{label.toLowerCase()}, {Math.round((load[key] / load.totalHours) * 100)}%</span>
          </p>
        ))}
      </TooltipContent>
    </Tooltip>
  );
}

/** Runs down through every row, to the one that names it and gives the number. */
function AverageLine({ summary }: { summary: Fairness }) {
  return <span aria-hidden className="pointer-events-none absolute inset-y-0 border-l-[1.5px] border-dashed border-muted-foreground" style={{ left: `${100 / summary.ratio}%` }} />;
}
