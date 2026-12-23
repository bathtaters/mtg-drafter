import type { Game } from "@prisma/client";
import type { QueueSlot } from "types/roto";
import { BOT, rotoAutopickSeconds, rotoTimerSeconds } from "assets/constants";

export type QueueRow = {
  id: string;
  order: number;
  parentId: string | null;
  cardId: string;
};

/** Errors thrown for expected rotisserie failures (turn order, taken cards...).
 *  Carries a non-Prisma `code` so `retry()` surfaces it immediately. */
export class RotoError extends Error {
  code = "ROTO";
  /** The draft moved on while this was in flight (lost a pick race, game paused,
   *  turn changed...). Expected, so the engine just re-reads the game state. */
  constructor(
    message: string,
    public stale = false,
  ) {
    super(message);
  }
}

/** Seats that autopick on the short clock: autopick players & bots. */
export const isAutopicking = (seat: {
  autopick?: boolean | null;
  sessionId?: string | null;
}) => !!seat.autopick || seat.sessionId === BOT;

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
  now = Date.now(),
  autopick = false,
) => {
  const seconds = getRotoPickSeconds(timerBase, autopick);
  return !seconds
    ? null
    : (pause != null ? Number(pause) : now) + seconds * 1000;
};

/** Convert DB queue rows (primaries + backups) into ordered slots. */
export function rowsToSlots(rows: QueueRow[]): QueueSlot[] {
  const byOrder = (a: QueueRow, b: QueueRow) => a.order - b.order;
  const backups = new Map<string, QueueRow[]>();
  rows.forEach((row) => {
    if (!row.parentId) return;
    backups.set(row.parentId, [...(backups.get(row.parentId) ?? []), row]);
  });

  return rows
    .filter(({ parentId }) => !parentId)
    .sort(byOrder)
    .map(({ id, cardId }) => ({
      card: cardId,
      backups: (backups.get(id) ?? []).sort(byOrder).map((b) => b.cardId),
    }));
}

/** IDs of the primary rows whose slot contains the card (as pick or backup).
 *  Deleting them also deletes their backups (cascade). */
export function slotRowIdsContaining(rows: QueueRow[], cardId: string) {
  const backupSlots = new Set(
    rows
      .filter((r) => r.parentId && r.cardId === cardId)
      .map((r) => r.parentId),
  );
  return rows
    .filter(
      (row) =>
        !row.parentId && (row.cardId === cardId || backupSlots.has(row.id)),
    )
    .map(({ id }) => id);
}

/** Remove duplicate backups and backups that repeat the slot's own card. */
export const normalizeSlots = (slots: QueueSlot[]): QueueSlot[] =>
  slots.map(({ card, backups }) => ({
    card,
    backups: [...new Set(backups)].filter((id) => id !== card),
  }));
