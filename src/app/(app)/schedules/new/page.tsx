import type { Metadata } from "next";

import { ScheduleEditorPage } from "@/components/schedules/editor/schedule-editor";

export const metadata: Metadata = { title: "New schedule" };

export default function NewSchedulePage() {
  return <ScheduleEditorPage />;
}
