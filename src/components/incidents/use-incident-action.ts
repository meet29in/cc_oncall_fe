import { useMutation, useQueryClient } from "@tanstack/react-query";

import { request } from "@/lib/api";
import { queries } from "@/lib/queries";
import type { IncidentDetail } from "@/lib/types";

/** Acknowledges, resolves or escalates an incident, and shows the result everywhere at once. */
export function useIncidentAction(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (action: "acknowledge" | "resolve" | "escalate") => request<IncidentDetail>("POST", `/incidents/${id}/${action}`),
    onSuccess: (detail) => client.setQueryData(queries.incident(id).queryKey, detail),
    // Someone else may have got there first, in which case the page is what needs to catch up.
    onSettled: () => client.invalidateQueries({ queryKey: ["incidents"] }),
  });
}
