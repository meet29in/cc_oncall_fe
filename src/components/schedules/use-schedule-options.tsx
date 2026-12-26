import { CalendarRange } from "lucide-react";

import type { Option } from "@/components/combobox";
import { useSchedules, useTeams } from "@/lib/directory";

/** Every schedule, for a list to choose from. Searching it finds them by identifier too. */
export function useScheduleOptions(): Option[] {
  const teams = useTeams();
  return [...useSchedules().values()].map(({ id, name, teamId, identifier }) => ({
    value: id,
    label: name,
    hint: teams.get(teamId)?.name,
    icon: <CalendarRange className="size-4 text-muted-foreground" />,
    keywords: [identifier],
  }));
}
