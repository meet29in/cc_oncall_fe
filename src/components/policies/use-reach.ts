import { useBoard } from "@/hooks/use-board";
import { canBePaged, useTeams, useUsers } from "@/lib/directory";

import { reach } from "./chain";

/** Finds who a target is at the moment, or null while that is still loading. */
export function useReach() {
  const { board } = useBoard();
  const teams = useTeams();
  const users = useUsers();
  return board ? reach(board, teams, (id) => canBePaged(users.get(id))) : null;
}
