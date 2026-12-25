import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import type { Metadata } from "next";
import { Suspense } from "react";

import { Home } from "@/components/home/home";
import { PageSkeleton } from "@/components/page-skeleton";
import { twoMonthsFrom, weekFrom } from "@/lib/board";
import { queries } from "@/lib/queries";
import { displayZone, renderTime, serverQueries } from "@/lib/server-api";

export const metadata: Metadata = { title: "Home" };

export default function HomePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LoadedHome />
    </Suspense>
  );
}

/** This is the page people open from bed at 3 a.m., so it arrives with its data in it. */
async function LoadedHome() {
  const client = await serverQueries();
  await client.prefetchQuery(queries.me);
  const me = client.getQueryData(queries.me.queryKey);
  if (me) {
    const now = renderTime();
    const zone = await displayZone(me);
    await Promise.all([
      client.prefetchQuery(queries.board(weekFrom(now, zone))),
      client.prefetchQuery(queries.shifts(me.user.id, twoMonthsFrom(now, zone))),
      client.prefetchQuery(queries.incidents({ status: "triggered,acknowledged", mine: true })),
      client.prefetchQuery(queries.savedFilters),
      client.prefetchQuery(queries.services),
    ]);
  }
  return (
    <HydrationBoundary state={dehydrate(client)}>
      <Home />
    </HydrationBoundary>
  );
}
