import type { BasicPlayer } from "types/game";
import type { RotoPick } from "types/roto";
import { getPickNumber, isAscending } from "../../shared/roto.utils";

type BoardCell = {
  seat: number;
  playerId: string;
  /** Overall pick number of this cell (1-based) */
  n: number;
  /** The pick made here, once it has happened */
  pick?: RotoPick;
};
type BoardRow = {
  round: number;
  /** Round runs seat 0 -> last (odd rounds) */
  ascending: boolean;
  cells: BoardCell[];
};

/** The draft grid: one row per round, one column per seat. Every cell knows
 *  which overall pick it is, whether or not that pick has been made. */
export function buildBoard(
  players: Pick<BasicPlayer, "id">[],
  picks: RotoPick[],
  roundCount: number,
): BoardRow[] {
  const byNumber = new Map(picks.map((pick) => [pick.n, pick]));
  const seats = players.length;

  return [...Array(Math.max(roundCount, 0))].map((_, r) => {
    const round = r + 1;
    return {
      round,
      ascending: isAscending(round),
      cells: players.map(({ id }, seat) => {
        const n = getPickNumber(round, seat, seats) + 1;
        return { seat, playerId: id, n, pick: byNumber.get(n) };
      }),
    };
  });
}

/** A player's picks in draft order. */
export const getPlayerPickList = (picks: RotoPick[], playerId: string) =>
  picks.filter((pick) => pick.playerId === playerId).sort((a, b) => a.n - b.n);

/** "R2 ←": the round, and which way its picks run */
export const roundLabel = ({ round, ascending }: Pick<BoardRow, "round" | "ascending">) =>
  `R${round} ${ascending ? "→" : "←"}`;
