"use client";

import { Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Restriction } from "@/engine/types";
import { weekdays } from "@/lib/describe-layer";
import { cn } from "@/lib/utils";

import { windowPresets } from "./draft";

const longNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const same = (a: Restriction[], b: Restriction[]) => JSON.stringify(a) === JSON.stringify(b);

/** When a layer applies: always, or in windows on certain days. */
export function WindowsField({ id, windows, errors, onChange }: {
  id: string;
  windows: Restriction[];
  /** What is wrong with each window. */
  errors: (string | undefined)[];
  onChange: (windows: Restriction[]) => void;
}) {
  const preset = windows.length === 0 ? "always" : same(windows, windowPresets.business.windows) ? "business" : same(windows, windowPresets.nights.windows) ? "nights" : "custom";
  const replace = (i: number, change: Partial<Restriction>) => onChange(windows.with(i, { ...windows[i], ...change }));
  return (
    <div className="grid gap-2.5">
      <label htmlFor={id} className="text-sm leading-none font-medium">Applies</label>
      <Select
        value={preset}
        onValueChange={(value) => {
          if (value === "always") onChange([]);
          else if (value === "business" || value === "nights") onChange(windowPresets[value].windows);
          else onChange(windows.length > 0 ? windows : windowPresets.business.windows);
        }}
      >
        <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="always">All the time</SelectItem>
          <SelectItem value="business">Business hours, Mon–Fri 09:00–17:00</SelectItem>
          <SelectItem value="nights">Nights and weekends</SelectItem>
          <SelectItem value="custom" disabled={preset !== "custom"}>Certain days and hours, as below</SelectItem>
        </SelectContent>
      </Select>
      {windows.map((window, i) => (
        <div key={i} className={cn("grid gap-2.5 rounded-lg border p-3", errors[i] && "border-alarm")}>
          <div className="flex items-center justify-between gap-2">
            <div role="group" aria-label="Days" className="flex flex-wrap gap-1">
              {weekdays.map((name, d) => {
                const on = window.days.includes(d + 1);
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={on}
                    aria-label={longNames[d]}
                    onClick={() => replace(i, { days: on ? window.days.filter((x) => x !== d + 1) : [...window.days, d + 1].sort() })}
                    className={cn(
                      "h-8 w-10 rounded-md border text-xs outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50",
                      on && "border-primary bg-primary font-semibold text-primary-foreground hover:bg-primary",
                    )}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove these hours" onClick={() => onChange(windows.toSpliced(i, 1))}><X /></Button>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Input type="time" aria-label="From" className="w-32" value={window.start} onChange={(e) => replace(i, { start: e.target.value })} />
            until
            <Input type="time" aria-label="Until" className="w-32" value={window.end} onChange={(e) => replace(i, { end: e.target.value })} />
            <span className="text-xs text-muted-foreground">
              {window.start && window.start === window.end && (window.start === "00:00" ? "The whole day" : "A full day")}
              {window.end && window.end < window.start && (window.end === "00:00" ? "Midnight" : "The next day")}
            </span>
          </div>
          {errors[i] && <p role="alert" className="text-xs text-alarm">{errors[i]}</p>}
        </div>
      ))}
      {windows.length > 0 && (
        <div>
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange([...windows, { days: [6, 7], start: "09:00", end: "17:00" }])}><Plus /> Add more hours</Button>
        </div>
      )}
    </div>
  );
}
