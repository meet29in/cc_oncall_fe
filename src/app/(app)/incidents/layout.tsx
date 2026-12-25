"use client";

import { useSelectedLayoutSegment } from "next/navigation";

import { IncidentList } from "@/components/incidents/incident-list";
import { cn } from "@/lib/utils";

/** The list stays put while incidents open beside it. On a phone there is room for one or the other. */
export default function IncidentsLayout({ children }: LayoutProps<"/incidents">) {
  const open = useSelectedLayoutSegment() !== null;
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[23rem_minmax(0,1fr)] xl:grid-cols-[26rem_minmax(0,1fr)]">
      <div className={cn("min-w-0", open && "max-lg:hidden")}><IncidentList /></div>
      <div className={cn("min-w-0", !open && "max-lg:hidden")}>{children}</div>
    </div>
  );
}
