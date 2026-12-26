import { resolveIdentifier } from "@/lib/identifiers";
import type { BoardEntry, EscalationStep, Schedule, Target, Team } from "@/lib/types";

/** One step of a policy, as it would go if an incident began at this moment. */
export interface Stage {
  /** Minutes after the incident begins. */
  after: number;
  step: number;
  people: string[];
  /** Someone in this step who has already been paged by an earlier one. */
  repeated: string[];
}

/**
 * Who would be paged, and when, if nobody answered. Like the backend, it skips a step
 * that finds nobody without waiting. `ends` is when the last round has run out.
 */
export function walk(steps: EscalationStep[], repeatCount: number, peopleOf: (target: Target) => string[]): { stages: Stage[]; ends: number } {
  const stages: Stage[] = [];
  const paged = new Set<string>();
  let after = 0;
  for (const [i, { targets, waitMinutes }] of steps.entries()) {
    const people = [...new Set(targets.flatMap(peopleOf))];
    stages.push({ after, step: i, people, repeated: people.filter((id) => paged.has(id)) });
    people.forEach((id) => paged.add(id));
    if (people.length > 0) after += waitMinutes;
  }
  return { stages, ends: after * (repeatCount + 1) };
}

/** Finds people as the backend will: whoever is on call now, all of a team, or the person themselves. */
export function reach(board: BoardEntry[], schedules: Map<string, Schedule>, teams: Map<string, Team>, canBePaged: (userId: string) => boolean) {
  const onCall = (scheduleId?: string) => [board.find((entry) => entry.scheduleId === scheduleId)?.current?.userId ?? ""];
  return ({ type, id }: Target): string[] => {
    const found = {
      user: () => [id],
      team: () => teams.get(id)?.members.map((m) => m.userId) ?? [],
      schedule: () => onCall(id),
      identifier: () => onCall(resolveIdentifier(schedules.values(), id)?.id),
    }[type]();
    return found.filter((userId) => userId !== "" && canBePaged(userId));
  };
}
