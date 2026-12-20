import type { Player } from "@prisma/client";
import type { QueueSlot } from "types/roto";
import prisma from "backend/libs/db";
import retry from "backend/libs/retry";
import {
  RotoError,
  normalizeSlots,
  rowsToSlots,
} from "backend/utils/roto/roto.utils";

const rowSelect = {
  id: true,
  order: true,
  parentId: true,
  cardId: true,
} as const;

export const getQueueSlots = (playerId: Player["id"]) =>
  prisma.queuedCard
    .findMany({ where: { playerId }, select: rowSelect })
    .then(rowsToSlots);

/** Replace a player's whole queue. Cards that aren't part of the player's
 *  game are dropped. Returns the queue as stored. */
export async function setQueueSlots(
  playerId: Player["id"],
  slots: QueueSlot[],
): Promise<QueueSlot[]> {
  const player = await prisma.player.findUnique({
    where: { id: playerId },
    select: { gameId: true },
  });
  if (!player) throw new RotoError("Player not found");

  const ids = [
    ...new Set(slots.flatMap(({ card, backups }) => [card, ...backups])),
  ];
  const inGame = new Set(
    (
      await prisma.gameCard.findMany({
        where: { id: { in: ids }, gameId: player.gameId },
        select: { id: true },
      })
    ).map(({ id }) => id),
  );
  const clean = normalizeSlots(slots)
    .filter(({ card }) => inGame.has(card))
    .map(({ card, backups }) => ({
      card,
      backups: backups.filter((id) => inGame.has(id)),
    }));

  await retry(() =>
    prisma.$transaction(async (tx) => {
      await tx.queuedCard.deleteMany({ where: { playerId } });
      if (!clean.length) return;

      // Primaries: `order` = slot position. Backups: `order` = position in slot.
      const primaries = await tx.queuedCard.createManyAndReturn({
        data: clean.map(({ card }, order) => ({
          playerId,
          cardId: card,
          order,
        })),
        select: { id: true, order: true },
      });
      const parentIds = new Map(primaries.map(({ id, order }) => [order, id]));

      const backups = clean.flatMap(({ backups }, slot) =>
        backups.map((cardId, order) => ({
          playerId,
          cardId,
          order,
          parentId: parentIds.get(slot) as string,
        })),
      );
      if (backups.length) await tx.queuedCard.createMany({ data: backups });
    }),
  );

  return clean;
}

/** Queues belong to the person in the seat: clear when the seat changes hands. */
export const clearQueue = (playerId: Player["id"]) =>
  prisma.queuedCard.deleteMany({ where: { playerId } });
