import type { Game } from "@prisma-gen/client";
import type { QueueSlot } from "types/roto";
import { rotoAutopickSeconds, rotoTimerSeconds } from "assets/constants";

/** Errors thrown for expected rotisserie failures (turn order, taken cards...).
 *  Carries a non-Prisma `code` so `retry()` surfaces it immediately. */
export class RotoError extends Error {
  code = "ROTO";
}

export function assertRoto<G extends Pick<Game, "type">>(
  game: G | null | undefined,
): asserts game is G {
  if (game?.type !== "rotisserie")
    throw new RotoError("This is not a rotisserie draft");
}

/** A stored BigInt time (ms) as a number */
export const toMs = (time: bigint | null) =>
  time == null ? null : Number(time);

/** Seconds allowed per pick for a `Game.timerBase` (0 = no timer). */
export const getRotoPickSeconds = (
  timerBase: Game["timerBase"],
  autopick = false,
) => (autopick ? rotoAutopickSeconds : (rotoTimerSeconds[timerBase ?? 0] ?? 0));

/** Absolute deadline (ms) for a pick starting now. While the game is paused the
 *  deadline is measured from the pause time, because `resumeGame` pushes every
 *  stored timer forward by the length of the pause. */
export const getPickDeadline = (
  timerBase: Game["timerBase"],
  pause: number | bigint | null,
  autopick = false,
) => {
  const seconds = getRotoPickSeconds(timerBase, autopick);
  return !seconds
    ? null
    : (pause != null ? Number(pause) : Date.now()) + seconds * 1000;
};

/** Time left (ms) until a deadline. While paused the clock is stopped at the
 *  pause time (see getPickDeadline). */
export const getRemaining = (
  deadline: number | null,
  pause: number | null,
  now = Date.now(),
) => (deadline == null ? null : Math.max(deadline - (pause ?? now), 0));

/** Remove duplicate backups and backups that repeat the slot's own card. */
export const normalizeSlots = (slots: QueueSlot[]): QueueSlot[] =>
  slots.map(({ card, backups }) => ({
    card,
    backups: [...new Set(backups)].filter((id) => id !== card),
  }));
