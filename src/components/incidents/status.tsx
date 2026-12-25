import { CheckCheck, CircleCheck, Siren } from "lucide-react";

import type { IncidentStatus, Severity } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Red, amber and green, always with the word. `fill` is for shapes that carry no text. */
export const statuses: Record<IncidentStatus, { label: string; icon: typeof Siren; text: string; soft: string; fill: string }> = {
  triggered: { label: "Triggered", icon: Siren, text: "text-alarm", soft: "bg-alarm-soft", fill: "bg-alarm" },
  acknowledged: { label: "Acknowledged", icon: CheckCheck, text: "text-caution", soft: "bg-caution-soft", fill: "bg-caution-fill" },
  resolved: { label: "Resolved", icon: CircleCheck, text: "text-clear", soft: "bg-clear-soft", fill: "bg-clear-fill" },
};

export function StatusBadge({ status, className }: { status: IncidentStatus; className?: string }) {
  const { label, icon: Icon, text, soft } = statuses[status];
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold", soft, text, className)}>
      <Icon className="size-3.5" aria-hidden /> {label}
    </span>
  );
}

const severities: Record<Severity, { label: string; bars: number }> = {
  critical: { label: "Critical", bars: 4 },
  error: { label: "Error", bars: 3 },
  warning: { label: "Warning", bars: 2 },
  info: { label: "Info", bars: 1 },
};

/** Severity as signal bars, because color already stands for status. */
export function SeverityMark({ severity, showLabel = true, className }: { severity: Severity; showLabel?: boolean; className?: string }) {
  const { label, bars } = severities[severity];
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)} title={showLabel ? undefined : `${label} severity`}>
      <svg viewBox="0 0 16 12" className="h-3 w-4 shrink-0" aria-hidden fill="currentColor">
        {[1, 2, 3, 4].map((n) => <rect key={n} x={(n - 1) * 4.2} y={12 - n * 3} width="3" height={n * 3} rx="0.75" opacity={n <= bars ? 1 : 0.22} />)}
      </svg>
      <span className={showLabel ? undefined : "sr-only"}>{label}</span>
    </span>
  );
}
