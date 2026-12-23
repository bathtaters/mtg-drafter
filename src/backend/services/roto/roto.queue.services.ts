import type { Player } from "@prisma/client";
import type { QueueSlot } from "types/roto";
import prisma from "backend/libs/db";
import retry from "backend/libs/retry";
import { RotoError, normalizeSlots } from "backend/utils/roto/roto.utils";
import { slotCards } from "components/game/shared/roto.utils";

export const getQueueSlots = (playerId: Player["id"]) =>
  prisma.player
    .findUnique({ where: { id: playerId }, select: { queue: true } })
    .then((player) => (player?.queue ?? []) as QueueSlot[]);

/** Replace a player's whole queue. Cards that aren't part of the player's
 *  game are dropped, as is any slot with a card the player already owns (a
 *  pick satisfies every slot containing it, so a stale copy of the queue that
 *  still has such a slot must not bring it back). Returns the queue as stored. */
export async function setQueueSlots(
  playerId: Player["id"],
  slots: QueueSlot[],
): Promise<QueueSlot[]> {
  const player = await prisma.player.findUnique({
    where: { id: playerId },
    select: { gameId: true },
  });
  if (!player) throw new RotoError("Player not found");

  const normalized = normalizeSlots(slots);
  const ids = [
    ...new Set(normalized.flatMap(({ card, backups }) => [card, ...backups])),
  ];

  return retry(() =>
    prisma.$transaction(async (tx) => {
      // Read ownership inside the transaction so a racing pick conflicts
      // with (and re-runs) this save instead of being overwritten by it
      const cards = await tx.gameCard.findMany({
        where: { id: { in: ids }, gameId: player.gameId },
        select: { id: true, playerId: true },
      });
      const inGame = new Set(cards.map(({ id }) => id));
      const mine = new Set(
        cards.filter((c) => c.playerId === playerId).map(({ id }) => id),
      );

      const queue = normalized
        .filter(({ card }) => inGame.has(card))
        .map(({ card, backups }) => ({
          card,
          backups: backups.filter((id) => inGame.has(id)),
        }))
        .filter((slot) => !slotCards(slot).some((id) => mine.has(id)));

      await tx.player.update({ where: { id: playerId }, data: { queue } });
      return queue;
    }),
  );
}

/** Queues belong to the person in the seat: clear when the seat changes hands. */
export const clearQueue = (playerId: Player["id"]) =>
  prisma.player.update({ where: { id: playerId }, data: { queue: [] } });

// Edits to one player's queue must apply in the order they were sent, or a
// slow earlier save could land after (and undo) a later one.
declare global {
  var __rotoQueueTails: Map<string, Promise<unknown>> | undefined;
}
const tails = (globalThis.__rotoQueueTails ??= new Map());

/** Run `task` after every earlier task with the same key has finished. */
export function serialized<T>(key: string, task: () => Promise<T>): Promise<T> {
  const run = (tails.get(key) ?? Promise.resolve())
    .catch(() => undefined)
    .then(task);
  tails.set(key, run);
  const cleanup = () => {
    if (tails.get(key) === run) tails.delete(key);
  };
  run.then(cleanup, cleanup);
  return run;
}
