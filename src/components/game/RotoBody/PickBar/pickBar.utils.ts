import type { BasicPlayer } from "types/game";
import type { RotoPick, RotoState } from "types/roto";
import { buildBoard } from "../Board/board.utils";

/** Sizes (rem) of the stream's parts: the track is positioned with these, so
 *  the tiles take their width from them too */
export const TILE_REM = 6;
export const ROUND_REM = 1.25;
export const GAP_REM = 0.25;

export type StreamItem =
  | { type: "round"; round: number }
  | {
      type: "pick";
      /** Overall pick number (1-based) */
      n: number;
      seat: number;
      playerId: string;
      /** The pick made here, once it has happened */
      pick?: RotoPick;
    };

/** Every pick of the draft in order, with a marker before each round. */
export function getPickStream(
  players: Pick<BasicPlayer, "id">[],
  picks: RotoPick[],
  roundCount: number,
): StreamItem[] {
  return buildBoard(players, picks, roundCount).flatMap(({ round, cells }) => [
    { type: "round" as const, round },
    ...cells
      .map(({ n, seat, playerId, pick }) => ({
        type: "pick" as const,
        n,
        seat,
        playerId,
        pick,
      }))
      .sort((a, b) => a.n - b.n),
  ]);
}

/** The pick the stream is centred on: the one on the clock (the last one once it's over). */
export const getCurrentPick = (state: RotoState) =>
  state.ended ? state.picksTotal : state.picksMade + 1;

/** How far (rem) from the track's left edge to the middle of pick `currentN`'s tile. */
export function getTrackOffset(items: StreamItem[], currentN: number) {
  let offset = 0;
  for (const item of items) {
    if (item.type === "pick" && item.n === currentN)
      return offset + TILE_REM / 2;
    offset += (item.type === "round" ? ROUND_REM : TILE_REM) + GAP_REM;
  }
  return Math.max(offset - GAP_REM - TILE_REM / 2, 0); // (Past the end: the last tile)
}
