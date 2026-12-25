"use client";

import { ChevronDown, Copy, Ellipsis, Trash2 } from "lucide-react";
import { useId } from "react";

import { Field } from "@/components/field";
import { MoveButtons } from "@/components/reorder";
import { TimezonePicker } from "@/components/timezone-picker";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { describeLayer, describeRotation } from "@/lib/describe-layer";
import { useSession, useUsers } from "@/lib/directory";
import { useNow } from "@/lib/now";
import { firstName } from "@/lib/people";
import { dayAndClock, fromLocalInput, iso, startOfDay, toLocalInput, zoneCity } from "@/lib/time";
import { cn } from "@/lib/utils";

import { missing, type DraftLayer } from "./draft";
import { MembersField } from "./members-field";
import { WindowsField } from "./windows-field";

const cadences = [
  { value: "1 days", label: "Every day" },
  { value: "7 days", label: "Every week" },
  { value: "14 days", label: "Every 2 weeks" },
];

/** One rotation: its people, its cadence, and when it applies. Every time in it is on the layer's own clocks. */
export function LayerCard({ layer, scheduleZone, teamId, index, count, errors, open, onToggle, onChange, onMove, onDuplicate, onRemove }: {
  layer: DraftLayer;
  scheduleZone: string;
  teamId: string;
  /** Position from the top of the stack. */
  index: number;
  count: number;
  /** What the server said is wrong, by field name. */
  errors: Record<string, string>;
  open: boolean;
  onToggle: () => void;
  onChange: (change: Partial<DraftLayer>) => void;
  onMove: (to: number) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const id = useId();
  const { user } = useSession();
  const users = useUsers();
  const now = useNow(60_000);
  const zone = layer.timezone;
  const preset = cadences.find((c) => c.value === `${layer.shiftLength} ${layer.shiftUnit}`)?.value ?? "custom";
  const started = layer.effectiveFrom !== "" && Date.parse(layer.effectiveFrom) <= now;
  const first = users.get(layer.members[0])?.name;
  const gap = missing(layer);
  const hasErrors = Object.keys(errors).length > 0;

  return (
    <li className={cn("rounded-xl border bg-card", hasErrors && "border-alarm")}>
      <div className="flex items-center gap-1 py-2 pr-2 pl-1.5">
        <MoveButtons what={layer.name} index={index} count={count} onMove={onMove} />
        <button type="button" aria-expanded={open} aria-controls={`${id}-body`} onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-0.5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{layer.name || "Unnamed layer"}</span>
            <span className={cn("block truncate text-xs text-muted-foreground", (gap || hasErrors) && "text-alarm")}>
              {hasErrors ? "Something here needs attention" : gap ? `Not finished: ${gap}` : `${describeLayer(layer)}, ${layer.members.length} ${layer.members.length === 1 ? "person" : "people"}`}
            </span>
          </span>
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon-sm" aria-label={`More for ${layer.name}`}><Ellipsis /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onDuplicate}><Copy /> Duplicate</DropdownMenuItem>
            <DropdownMenuItem variant="destructive" disabled={count === 1} onSelect={onRemove}><Trash2 /> Remove layer</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {open && (
        <div id={`${id}-body`} className="grid gap-5 border-t p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Layer name" error={errors.name}>
              {(control) => <Input {...control} value={layer.name} onChange={(e) => onChange({ name: e.target.value })} />}
            </Field>
            <Field label="On clocks in" error={errors.timezone}>
              {(control) => (
                <TimezonePicker {...control} invalid={!!errors.timezone} className="w-full" value={zone} onChange={(timezone) => onChange({ timezone })}
                  suggestions={[{ zone: scheduleZone, note: "This schedule" }, { zone: user.timezone, note: "You" }]} />
              )}
            </Field>
          </div>

          <MembersField members={layer.members} teamId={teamId} error={errors.members} onChange={(members) => onChange({ members })} />

          <div className="grid gap-2">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field label="Hands over" className="max-sm:col-span-2">
                {(control) => (
                  <Select
                    value={preset}
                    onValueChange={(value) => {
                      if (value === "custom") return onChange({ shiftLength: 12, shiftUnit: "hours" });
                      const [n, unit] = value.split(" ");
                      onChange({ shiftLength: Number(n), shiftUnit: unit as DraftLayer["shiftUnit"] });
                    }}
                  >
                    <SelectTrigger {...control} className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {cadences.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                      <SelectItem value="custom">Custom</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </Field>
              <Field label="First handoff" error={errors.anchorDate}>
                {(control) => <Input {...control} type="date" value={layer.anchorDate} onChange={(e) => onChange({ anchorDate: e.target.value })} />}
              </Field>
              <Field label="At" error={errors.handoffTime}>
                {(control) => <Input {...control} type="time" value={layer.handoffTime} onChange={(e) => onChange({ handoffTime: e.target.value })} />}
              </Field>
            </div>
            {preset === "custom" && (
              <div className="flex items-center gap-2 text-sm">
                Every
                <Input
                  type="number" min={1} aria-label="Shift length" aria-invalid={!!errors.shiftLength} className="w-20"
                  value={layer.shiftLength || ""}
                  onChange={(e) => onChange({ shiftLength: Number(e.target.value) })}
                />
                <Select value={layer.shiftUnit} onValueChange={(unit) => onChange({ shiftUnit: unit as DraftLayer["shiftUnit"] })}>
                  <SelectTrigger aria-label="Hours or days" className="w-28"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="hours">hours</SelectItem><SelectItem value="days">days</SelectItem></SelectContent>
                </Select>
                {errors.shiftLength && <span role="alert" className="text-xs text-alarm">{errors.shiftLength}</span>}
              </div>
            )}
            {!gap && (
              <p className="text-xs text-muted-foreground">
                {describeRotation(layer)}, {zoneCity(zone)} time all year round. {first && layer.members.length > 1 && `${firstName(first)} takes the first turn.`}
              </p>
            )}
          </div>

          <WindowsField
            id={`${id}-windows`}
            windows={layer.restrictions}
            errors={layer.restrictions.map((_, i) => errors[`restrictions.${i}`])}
            onChange={(restrictions) => onChange({ restrictions })}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            {started ? (
              <div className="text-sm">
                <p className="mb-1.5 leading-none font-medium">Starts</p>
                <p className="text-muted-foreground">Running since {dayAndClock(layer.effectiveFrom, zone)}</p>
              </div>
            ) : (
              <Moment label="Starts" otherwise="As soon as it is saved" zone={zone} value={layer.effectiveFrom || null} initial={startOfDay(now, zone, 1)} error={errors.effectiveFrom} onChange={(t) => onChange({ effectiveFrom: t ?? "" })} />
            )}
            <Moment label="Ends" otherwise="Never" zone={zone} value={layer.effectiveUntil} initial={startOfDay(layer.effectiveFrom || now, zone, 2)} error={errors.effectiveUntil} onChange={(effectiveUntil) => onChange({ effectiveUntil })} />
          </div>
        </div>
      )}
    </li>
  );
}

/** A moment that may not be set. */
function Moment({ label, otherwise, value, initial, zone, error, onChange }: {
  label: string;
  /** What it means when it is not set. */
  otherwise: string;
  value: string | null;
  initial: number;
  zone: string;
  error?: string;
  onChange: (value: string | null) => void;
}) {
  return (
    <Field label={label} error={error}>
      {(control) => (
        <div className="grid gap-2">
          <Select value={value ? "at" : "unset"} onValueChange={(choice) => onChange(choice === "at" ? iso(initial) : null)}>
            <SelectTrigger {...control} className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="unset">{otherwise}</SelectItem><SelectItem value="at">At a set time</SelectItem></SelectContent>
          </Select>
          {value && (
            <Input
              type="datetime-local" aria-label={`${label} at`} value={toLocalInput(value, zone)}
              onChange={(e) => {
                const t = fromLocalInput(e.target.value, zone);
                if (t !== null) onChange(iso(t));
              }}
            />
          )}
        </div>
      )}
    </Field>
  );
}
