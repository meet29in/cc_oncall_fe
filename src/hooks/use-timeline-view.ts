import { usePathname, useSearchParams } from "next/navigation";

import { dateKey, rangeOf, views, type DateKey, type View } from "@/components/timeline/view";
import { useNow } from "@/lib/now";
import { useDisplayZone } from "@/lib/zone";

/** Which part of a schedule is on show. It is in the address, so a link shows someone else the same thing. */
export function useTimelineView() {
  const { zone } = useDisplayZone();
  const now = useNow(60_000);
  const pathname = usePathname();
  const params = useSearchParams();
  const today = dateKey(now, zone);
  const view = views.find((v) => v === params.get("view")) ?? "week";
  const asked = params.get("date") ?? "";
  const date = /^\d{4}-\d\d-\d\d$/.test(asked) && !Number.isNaN(Date.parse(asked)) ? asked : today;

  const show = (next: { view?: View; date?: DateKey }) => {
    const query = new URLSearchParams(params);
    const target = { view, date, ...next };
    if (target.view === "week") query.delete("view");
    else query.set("view", target.view);
    if (target.date === today) query.delete("date");
    else query.set("date", target.date);
    // Next picks this up without asking the server for the page again.
    window.history.replaceState(null, "", query.size > 0 ? `${pathname}?${query}` : pathname);
  };
  return { view, date, today, zone, range: rangeOf(view, date, zone), show };
}

export type TimelineView = ReturnType<typeof useTimelineView>;
