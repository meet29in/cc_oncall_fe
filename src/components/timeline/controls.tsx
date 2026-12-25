"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { TimelineView } from "@/hooks/use-timeline-view";

import { move, titleOf, type View } from "./view";

export function TimelineControls({ timeline: { view, date, today, zone, range, show } }: { timeline: TimelineView }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1">
        <Button variant="outline" size="icon" aria-label={`Previous ${view}`} onClick={() => show({ date: move(view, date, -1) })}><ChevronLeft /></Button>
        <Button variant="outline" onClick={() => show({ date: today })}>Today</Button>
        <Button variant="outline" size="icon" aria-label={`Next ${view}`} onClick={() => show({ date: move(view, date, 1) })}><ChevronRight /></Button>
      </div>
      {/* The title doubles as a date picker. */}
      <label className="relative rounded-md px-1.5 py-1 font-semibold focus-within:ring-3 focus-within:ring-ring/50 hover:bg-accent">
        <span aria-live="polite">{titleOf(view, range, zone)}</span>
        <input
          type="date"
          aria-label="Go to date"
          value={date}
          onChange={(event) => event.target.value && show({ date: event.target.value })}
          onClick={(event) => event.currentTarget.showPicker?.()}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
      <ToggleGroup type="single" variant="outline" spacing={0} value={view} onValueChange={(next) => next && show({ view: next as View })} aria-label="How much to show" className="ml-auto bg-card">
        <ToggleGroupItem value="day">Day</ToggleGroupItem>
        <ToggleGroupItem value="week">Week</ToggleGroupItem>
        <ToggleGroupItem value="month">Month</ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}
