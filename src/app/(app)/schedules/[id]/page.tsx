import type { Metadata } from "next";
import { Suspense } from "react";

import { PageSkeleton } from "@/components/page-skeleton";
import { ScheduleDetail } from "@/components/schedules/schedule-detail";

export const metadata: Metadata = { title: "Schedule" };

export default function SchedulePage({ params }: PageProps<"/schedules/[id]">) {
  return <Suspense fallback={<PageSkeleton />}>{params.then(({ id }) => <ScheduleDetail key={id} id={id} />)}</Suspense>;
}
