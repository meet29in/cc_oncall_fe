import type { Metadata } from "next";
import { Suspense } from "react";

import { PageSkeleton } from "@/components/page-skeleton";
import { ScheduleEditorPage } from "@/components/schedules/editor/schedule-editor";

export const metadata: Metadata = { title: "Edit schedule" };

export default function EditSchedulePage({ params }: PageProps<"/schedules/[id]/edit">) {
  return <Suspense fallback={<PageSkeleton />}>{params.then(({ id }) => <ScheduleEditorPage key={id} id={id} />)}</Suspense>;
}
