import { keepPreviousData, useQuery } from "@tanstack/react-query";

import type { Interval } from "@/engine/types";
import { weekFrom } from "@/lib/board";
import { useNow } from "@/lib/now";
import { queries } from "@/lib/queries";
import type { BoardEntry } from "@/lib/types";
import { useDisplayZone } from "@/lib/zone";

/** Who is on call for every schedule, now and over the next seven days. */
export function useBoard(): { board: BoardEntry[] | undefined; range: Interval } {
  const { zone } = useDisplayZone();
  const now = useNow(60_000);
  const week = weekFrom(now, zone);
  const { data: board } = useQuery({ ...queries.board(week), placeholderData: keepPreviousData });
  return { board, range: { start: Date.parse(week.from), end: Date.parse(week.to) } };
}
