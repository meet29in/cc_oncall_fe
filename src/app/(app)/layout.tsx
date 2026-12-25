import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AppShell } from "@/components/shell/app-shell";
import { ShellSkeleton } from "@/components/shell/shell-skeleton";
import { ApiError } from "@/lib/api";
import { NowProvider } from "@/lib/now";
import { queries } from "@/lib/queries";
import { displayZone, renderTime, serverQueries } from "@/lib/server-api";
import type { Me } from "@/lib/types";
import { ZoneProvider } from "@/lib/zone";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <SignedIn>{children}</SignedIn>
    </Suspense>
  );
}

/** Works out who is asking, and loads what almost every page needs. */
async function SignedIn({ children }: { children: React.ReactNode }) {
  const client = await serverQueries();
  let me: Me;
  try {
    me = await client.fetchQuery(queries.me);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/login");
    throw error;
  }
  await Promise.all([
    client.prefetchQuery(queries.users),
    client.prefetchQuery(queries.teams),
    client.prefetchQuery(queries.schedules),
    // For the counts in the navigation.
    client.prefetchQuery(queries.swaps),
    client.prefetchQuery(queries.incidents({ status: "triggered" })),
  ]);
  return (
    <HydrationBoundary state={dehydrate(client)}>
      <NowProvider at={renderTime()}>
        <ZoneProvider initial={await displayZone(me)}>
          <AppShell>{children}</AppShell>
        </ZoneProvider>
      </NowProvider>
    </HydrationBoundary>
  );
}
