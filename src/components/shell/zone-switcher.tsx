"use client";

import { Globe } from "lucide-react";
import { useSyncExternalStore } from "react";

import { TimezonePicker } from "@/components/timezone-picker";
import { useSession } from "@/lib/directory";
import { useNow } from "@/lib/now";
import { clock, zoneCity, zoneOffset } from "@/lib/time";
import { useDisplayZone } from "@/lib/zone";

/** Shows which timezone the app is in, and what time it is there, and changes it. */
export function ZoneSwitcher({ compact = false }: { compact?: boolean }) {
  const { zone, setZone } = useDisplayZone();
  const { user } = useSession();
  const now = useNow();
  // The browser's own timezone is unknown while rendering on the server.
  const here = useSyncExternalStore(
    () => () => {},
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => null,
  );
  return (
    <TimezonePicker
      value={zone}
      onChange={setZone}
      suggestions={[
        { zone: user.timezone, note: "Yours" },
        ...(here ? [{ zone: here, note: "This device" }] : []),
        { zone: "UTC", note: "Universal" },
      ]}
    >
      <button
        type="button"
        className="flex h-11 w-full min-w-0 items-center gap-2.5 rounded-lg px-2.5 text-left outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Globe className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 text-sm leading-tight">
          <span className="block truncate">
            <span className="font-semibold">{clock(now, zone)}</span> {zoneCity(zone)}
          </span>
          {!compact && <span className="block text-xs text-muted-foreground">All times in {zoneOffset(zone, now)}</span>}
          <span className="sr-only">. Change timezone</span>
        </span>
      </button>
    </TimezonePicker>
  );
}
