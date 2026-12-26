"use client";

import { useSuspenseQuery } from "@tanstack/react-query";

import { resolveIdentifier } from "./identifiers";
import { queries } from "./queries";
import type { Me, Schedule, Team, User } from "./types";

/*
 * People, teams and schedules are on almost every page, so the app layout loads them
 * once and these hooks look things up in them.
 */

const byId = <T extends { id: string }>(items: T[]) => new Map(items.map((item) => [item.id, item]));

export interface Session extends Me {
  isAdmin: boolean;
  canRespond: boolean;
  /** Whether you may change a team's schedules, policies and services. */
  canConfigure: (teamId: string) => boolean;
  canManageTeam: (teamId: string) => boolean;
}

/** The signed-in user. The API makes the same checks. These only decide what to show. */
export function useSession(): Session {
  const { data: me } = useSuspenseQuery(queries.me);
  const isAdmin = me.user.role === "admin";
  const canRespond = me.user.role !== "viewer";
  return {
    ...me,
    isAdmin,
    canRespond,
    canConfigure: (teamId) => isAdmin || (canRespond && teamId in me.teams),
    canManageTeam: (teamId) => isAdmin || (canRespond && me.teams[teamId] === "manager"),
  };
}

/** Whether someone could answer a page. People who have left cannot, and viewers cannot acknowledge. */
export const canBePaged = (user: User | undefined) => !!user && user.active && user.role !== "viewer";

export function useUsers(): Map<string, User> {
  return useSuspenseQuery({ ...queries.users, select: byId<User> }).data;
}

export function useTeams(): Map<string, Team> {
  return useSuspenseQuery({ ...queries.teams, select: byId<Team> }).data;
}

export function useSchedules(): Map<string, Schedule> {
  return useSuspenseQuery({ ...queries.schedules, select: byId<Schedule> }).data;
}

/** The schedule that part of an address stands for, which is its ID or any of its identifiers. */
export function useSchedule(key: string): Schedule | undefined {
  const schedules = useSchedules();
  return schedules.get(key) ?? resolveIdentifier(schedules.values(), key);
}
