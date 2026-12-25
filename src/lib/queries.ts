import { queryOptions } from "@tanstack/react-query";

import type {
  BoardEntry, CalendarFeed, EscalationPolicy, Incident, IncidentDetail, LoadReport, Me, NotificationRule,
  PersonalShift, ResponseReport, SavedFilter, Schedule, Service, Swap, Team, TimeOff, Timeline, User,
} from "./types";

/** ISO timestamps, as query parameters. */
export type Range = { from: string; to: string };

export type IncidentFilter = { status: string; mine?: boolean; teamId?: string; serviceId?: string; q?: string };

/** For what a page can do without. If this fails to load, the rest of the page still shows. */
export const optional = <T extends object>(query: T) => ({ ...query, throwOnError: false as const });

/**
 * Everything the app reads. A query's key is also its address (see pathOf), so there is
 * one place to look up either, and invalidating ["schedules"] refreshes all that is
 * under it.
 */
export const queries = {
  me: queryOptions<Me>({ queryKey: ["me"] }),
  users: queryOptions<User[]>({ queryKey: ["users"] }),
  teams: queryOptions<Team[]>({ queryKey: ["teams"] }),
  notificationRules: queryOptions<NotificationRule[]>({ queryKey: ["me", "notification-rules"] }),
  savedFilters: queryOptions<SavedFilter[]>({ queryKey: ["me", "filters"] }),
  timeOff: queryOptions<TimeOff[]>({ queryKey: ["me", "time-off"] }),
  calendarFeeds: queryOptions<CalendarFeed[]>({ queryKey: ["me", "calendar-feeds"] }),

  board: (range: Range) => queryOptions<BoardEntry[]>({ queryKey: ["oncall", range] }),
  shifts: (userId: string, range: Range) => queryOptions<PersonalShift[]>({ queryKey: ["users", userId, "shifts", range] }),
  schedules: queryOptions<Schedule[]>({ queryKey: ["schedules"] }),
  timeline: (id: string, range: Range) => queryOptions<Timeline>({ queryKey: ["schedules", id, "timeline", range] }),
  swaps: queryOptions<Swap[]>({ queryKey: ["swaps"] }),

  policies: queryOptions<EscalationPolicy[]>({ queryKey: ["escalation-policies"] }),
  services: queryOptions<Service[]>({ queryKey: ["services"] }),
  incidents: (filter: IncidentFilter) => queryOptions<Incident[]>({ queryKey: ["incidents", filter] }),
  incident: (id: string) => queryOptions<IncidentDetail>({ queryKey: ["incidents", id] }),

  load: (range: Range, teamId: string) => queryOptions<LoadReport>({ queryKey: ["analytics", "load", { ...range, teamId }] }),
  response: (range: Range, teamId: string, timezone: string) =>
    queryOptions<ResponseReport>({ queryKey: ["analytics", "response", { ...range, teamId, timezone }] }),
};
