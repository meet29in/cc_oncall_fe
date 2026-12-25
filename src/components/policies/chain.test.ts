import { expect, it } from "vitest";

import type { BoardEntry, Target, Team } from "@/lib/types";

import { reach, walk } from "./chain";

const user = (id: string): Target => ({ type: "user", id });
const schedule = (id: string): Target => ({ type: "schedule", id });
const team = (id: string): Target => ({ type: "team", id });
const board = [
  { scheduleId: "primary", current: { userId: "ana" } },
  { scheduleId: "gap", current: null },
  { scheduleId: "stale", current: { userId: "gone" } },
] as unknown as BoardEntry[];
const teams = new Map([["all", { members: [{ userId: "ana" }, { userId: "ben" }, { userId: "gone" }] } as Team]]);
const peopleOf = reach(board, teams, (id) => id !== "gone");

it("adds up the waits", () => {
  const { stages, ends } = walk(
    [{ targets: [schedule("primary")], waitMinutes: 5 }, { targets: [user("ben")], waitMinutes: 10 }, { targets: [user("cleo")], waitMinutes: 15 }], 2, peopleOf);
  expect(stages.map((s) => [s.after, s.people])).toEqual([[0, ["ana"]], [5, ["ben"]], [15, ["cleo"]]]);
  expect(ends).toBe(90);
});

it("does not wait at a step that reaches nobody", () => {
  const { stages, ends } = walk([{ targets: [schedule("gap")], waitMinutes: 5 }, { targets: [user("ben")], waitMinutes: 10 }], 0, peopleOf);
  expect(stages.map((s) => [s.after, s.people])).toEqual([[0, []], [0, ["ben"]]]);
  expect(ends).toBe(10);
});

it("pages each person once per step, and leaves out anyone who has left", () => {
  const { stages } = walk([{ targets: [schedule("primary"), team("all"), schedule("stale"), team("deleted")], waitMinutes: 5 }], 0, peopleOf);
  expect(stages[0].people).toEqual(["ana", "ben"]);
});

it("points out people who were paged by an earlier step", () => {
  const { stages } = walk([{ targets: [user("ana")], waitMinutes: 5 }, { targets: [team("all")], waitMinutes: 5 }], 0, peopleOf);
  expect(stages.map((s) => s.repeated)).toEqual([[], ["ana"]]);
});
