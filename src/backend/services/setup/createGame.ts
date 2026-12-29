import type { DraftType, Player } from "@prisma-gen/client";
import type {
  BoosterOptions,
  CubeOptions,
  GenericOptions,
  RotoOptions,
} from "types/setup";
import prisma from "../../libs/db";
import retry from "../../libs/retry";
import {
  createPacks,
  createPlayers,
  randomUrl,
} from "../../utils/setup/setup.utils";
import buildBoosterPacks from "./buildBoosters";

export async function newCubeGame(
  { packSize, cardList, ...options }: CubeOptions,
  hostSessionId?: string
) {
  const packs = createPacks(
    cardList,
    options.playerCount * options.roundCount,
    packSize
  );
  return newGame("cube", { ...options, packs }, hostSessionId);
}

export async function newBoosterGame(
  { packList, basics, ...options }: BoosterOptions,
  hostSessionId?: string
) {
  const packs = await buildBoosterPacks(packList, options.playerCount, basics);
  return newGame(
    "booster",
    { ...options, roundCount: packList.length, packs },
    hostSessionId
  );
}

export async function newRotoGame(
  { pickCount, cardList, ...options }: RotoOptions,
  hostSessionId?: string
) {
  if (pickCount * options.playerCount > cardList.length)
    throw new Error(
      `Not enough cards (${cardList.length}). Must have at least ${pickCount * options.playerCount} for this size game.`
    );

  // The whole pool is one "pack"; picked cards are claimed by a player.
  const packs = [cardList.map((cardId) => ({ cardId, foil: false }))];
  return newGame(
    "rotisserie",
    { ...options, roundCount: pickCount, packs },
    hostSessionId
  );
}

// Generic Creator

async function newGame(
  type: DraftType,
  options: GenericOptions,
  hostId: Player["sessionId"] = null
) {
  const game = await retry(() =>
    prisma.game.create({
      select: {
        id: true,
        name: true,
        url: true,
        roundCount: true,
        timerBase: true,
        hostId: true,
      },
      data: {
        name: options.name,
        type,
        url: randomUrl(),
        roundCount: options.roundCount,
        hostId,
        players: { create: createPlayers(options.playerCount) },
        timerBase: options.timer || null,
        packs: {
          create: options.packs.map((pack, index) => ({
            index,
            cards: { create: pack },
          })),
        },
      },
    })
  );

  await retry(() =>
    prisma.logEntry.create({
      data: {
        gameId: game.id,
        hostId,
        action: "settings",
        data: JSON.stringify(game),
      },
    })
  );
  return game.url;
}
