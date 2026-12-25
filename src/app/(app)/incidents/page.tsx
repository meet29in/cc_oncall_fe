import type { Metadata } from "next";

import { IncidentOverview } from "@/components/incidents/incident-overview";

export const metadata: Metadata = { title: "Incidents" };

export default function IncidentsPage() {
  return <IncidentOverview />;
}
