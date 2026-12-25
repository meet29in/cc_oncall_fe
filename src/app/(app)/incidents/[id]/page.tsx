import type { Metadata } from "next";
import { Suspense } from "react";

import { IncidentConsole } from "@/components/incidents/incident-console";
import { PageSkeleton } from "@/components/page-skeleton";

export const metadata: Metadata = { title: "Incident" };

export default function IncidentPage({ params }: PageProps<"/incidents/[id]">) {
  return <Suspense fallback={<PageSkeleton />}>{params.then(({ id }) => <IncidentConsole key={id} id={id} />)}</Suspense>;
}
