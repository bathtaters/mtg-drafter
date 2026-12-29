import type { Game, Player } from "@prisma-gen/client";
import type { QueueSlot } from "types/roto";
import prisma from "backend/libs/db";
import retry from "backend/libs/retry";
import { normalizeSlots } from "backend/utils/roto/roto.utils";
import {
  removePickedCard,
  slotCards,
} from "components/game/shared/roto.utils";

export const getQueueSlots = (playerId: Player["id"]) =>
  prisma.player
    .findUnique({ where: { id: playerId }, select: { queue: true } })
    .then((player) => (player?.queue ?? []) as QueueSlot[]);

/** Replace a player's whole queue. Cards that aren't part of the player's
 *  game are dropped, and cards the player already owns come off it as their
 *  pick did (so a stale copy of the queue can't bring back what a pick used
 *  up). A slot only counts as used up by a backup if the stored queue no
 *  longer has it. Returns the queue as stored. */
export async function setQueueSlots(
  playerId: Player["id"],
  gameId: Game["id"],
  slots: QueueSlot[],
): Promise<QueueSlot[]> {
  const normalized = normalizeSlots(slots);
  const ids = [...new Set(normalized.flatMap(slotCards))];

  return retry(() =>
    prisma.$transaction(async (tx) => {
      // Read ownership inside the transaction so a racing pick conflicts
      // with (and re-runs) this save instead of being overwritten by it
      const cards = await tx.gameCard.findMany({
        where: { id: { in: ids }, gameId },
        select: { id: true, playerId: true },
      });
      const inGame = new Set(cards.map(({ id }) => id));
      const taken = new Set(
        cards.filter((c) => c.playerId).map(({ id }) => id),
      );
      const mine = cards.filter((c) => c.playerId === playerId);
      const stored = await tx.player
        .findUnique({ where: { id: playerId }, select: { queue: true } })
        .then((p) => ((p?.queue ?? []) as QueueSlot[]).map(({ card }) => card));
      // (A slot the stored queue still has wasn't used up, whatever is taken now)
      const isTaken = (id: string) => taken.has(id) && !stored.includes(id);

      const queue = mine.reduce(
        (slots, { id }) => removePickedCard(slots, id, isTaken),
        normalized
          .filter(({ card }) => inGame.has(card))
          .map(({ card, backups }) => ({
            card,
            backups: backups.filter((id) => inGame.has(id)),
          })),
      );

      await tx.player.update({ where: { id: playerId }, data: { queue } });
      return queue;
    }),
  );
}

/** Queues belong to the person in the seat: clear when the seat changes hands. */
export const clearQueue = (playerId: Player["id"]) =>
  prisma.player.update({ where: { id: playerId }, data: { queue: [] } });
