"use client";

import { useQueryClient } from "@tanstack/react-query";
import { WifiOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { toast } from "sonner";

import { listen } from "@/lib/live-stream";
import { queries } from "@/lib/queries";
import type { LiveEvent } from "@/lib/types";

/** What to fetch again after each kind of event. Keys cover everything beneath them. */
const affected: Record<LiveEvent["type"], string[]> = {
  resync: [],
  incident: ["incidents"],
  page: ["incidents"],
  schedule: ["schedules", "oncall", "users"],
  swap: ["swaps", "schedules", "oncall"],
};

/**
 * Keeps every page current. The server says what has changed, never what it changed to,
 * so data only ever arrives by the usual route. If the connection stays down, say so: an
 * incident list that has quietly stopped updating is worse than none.
 */
export function LiveUpdates() {
  const client = useQueryClient();
  const router = useRouter();
  const [offline, setOffline] = useState(false);
  /** The incidents you have been alerted to, with the browser's own notification if the page was hidden. */
  const alerts = useRef(new Map<string, Notification | null>());

  /** Takes an alert down once anyone has the incident. An incident never goes back to having nobody. */
  const settle = async (id: string) => {
    const incident = await client.fetchQuery({ ...queries.incident(id), staleTime: 0 }).catch(() => null);
    if (!incident || incident.status === "triggered") return;
    toast.dismiss(id);
    alerts.current.get(id)?.close();
    alerts.current.delete(id);
  };

  const receive = useEffectEvent((event: LiveEvent) => {
    // A page in the background only notes that its data is old. Coming to the front fetches it again.
    const refetchType = document.hidden ? "none" : "active";
    if (event.type === "resync") void client.invalidateQueries({ refetchType });
    for (const key of affected[event.type] ?? []) void client.invalidateQueries({ queryKey: [key], refetchType });
    for (const id of alerts.current.keys()) if (event.type === "resync" || event.id === id) void settle(id);

    if (event.type === "swap") {
      toast.info(event.message, { id: event.id, action: { label: "Open", onClick: () => router.push("/swaps") } });
    }
    if (event.type === "page") {
      const open = () => router.push(`/incidents/${event.id}`);
      // The server repeats this whenever we connect, until someone has the incident. The id keeps that to one alert.
      toast.error("You are being paged", { id: event.id, description: event.message, duration: Infinity, action: { label: "Open", onClick: open } });
      if (alerts.current.has(event.id)) return;
      let notification: Notification | null = null;
      if (document.hidden && "Notification" in window && Notification.permission === "granted") {
        notification = new Notification("You are being paged", { body: event.message, tag: event.id, requireInteraction: true });
        notification.onclick = () => {
          window.focus();
          notification?.close();
          open();
        };
      }
      alerts.current.set(event.id, notification);
    }
  });

  const refused = useEffectEvent(() => {
    // If it is because the session has ended, asking who we are leads to the sign-in page.
    void client.refetchQueries({ queryKey: queries.me.queryKey, exact: true });
  });

  useEffect(() => listen({ event: receive, offline: setOffline, refused }), []);

  if (!offline) return null;
  return (
    <p role="status" className="flex items-center justify-center gap-2 border-b bg-caution-soft px-4 py-2 text-sm text-caution">
      <WifiOff className="size-4 shrink-0" aria-hidden />
      Live updates have stopped, so this page may be out of date. Reconnecting…
    </p>
  );
}
