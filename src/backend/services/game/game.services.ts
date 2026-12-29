import type { GameCard, Board, Pack } from "@prisma-gen/client";
import type { Game, LiveOptions, Player } from "types/game";
import prisma from "../../libs/db";
import retry from "../../libs/retry";
import {
  adaptDbGame,
  getMaxPackSize,
  getNextPlayerId,
  getPackIdx,
} from "../../utils/game/game.utils";

const basicPlayer /* Prisma.Game$playersArgs */ = {
  select: {
    id: true,
    name: true,
    sessionId: true,
    pick: true,
    index: true,
    autopick: true,
  },
  orderBy: { index: "asc" as const },
};
const basicGame /* Prisma.GameArgs */ = {
  select: {
    id: true,
    round: true,
    roundCount: true,
    players: {
      select: { id: true, pick: true },
      orderBy: { index: "asc" as const },
    },
  },
};

/** Refuses a pick without retrying it (pickCard reports it as "Card") */
const notPickable = () =>
  Object.assign(new Error("Card is not pickable"), { code: "P2025" });

export function getGame(
  url?: Game["url"],
  includePacks = true,
  id?: Game["id"],
) {
  return prisma.game
    .findUnique({
      where: url == null ? { id } : { url },
      include: {
        players: basicPlayer,
        watchers: { select: { sessionId: true, name: true } },
        banned: true,
        packs: includePacks && {
          orderBy: { index: "asc" },
          include: {
            cards: {
              include: {
                card: { include: { otherFaces: { include: { card: true } } } },
              },
            },
          },
        },
      },
    })
    .then(adaptDbGame);
}

export function getRoundPackSize(
  gameId: Game["id"],
  round: number,
  roundCount: number,
  playerCount: number,
) {
  return prisma.gameCard
    .groupBy({
      where: { gameId },
      by: ["packIdx"],
      orderBy: { packIdx: "asc" },
      _count: true,
    })
    .then((counts) => getMaxPackSize(counts, round, roundCount, playerCount));
}

export function updateGame(
  id: Game["id"],
  options: LiveOptions,
  hostId: Player["sessionId"],
  newHost?: Player["id"],
) {
  const select = Object.keys(options).reduce(
    (opts, key) => ({ ...opts, [key]: true }),
    {} as Record<keyof LiveOptions, true>,
  );
  if (options.timerBase === 0) options.timerBase = null;
  return retry(() =>
    prisma.$transaction([
      prisma.game.update({ where: { id }, data: options, select }),

      prisma.logEntry.create({
        data: {
          gameId: id,
          hostId,
          action: "settings",
          data: JSON.stringify(options),
          playerId: newHost,
        },
      }),
    ]),
  ).then(([result]) => result);
}

export async function nextRound(
  id: Game["id"],
  round: Game["round"],
  hostId: Player["sessionId"],
) {
  const game = await retry(() =>
    prisma.game.update({
      where: { id },
      data: {
        round: round,
        players: {
          updateMany: {
            where: {},
            data: { pick: 1, timer: null },
          },
        },
      },
      select: { round: true, roundCount: true },
    }),
  );
  if (!game) throw new Error("Game not found");

  await retry(() =>
    prisma.logEntry.create({
      data: {
        gameId: id,
        hostId,
        action: "round",
        data: `${game.round > game.roundCount ? "END" : game.round}`,
      },
    }),
  );

  return game.round;
}

export async function pauseGame(id: Game["id"], hostId: Player["sessionId"]) {
  return retry(() =>
    prisma.$transaction(async (tx) => {
      const now = Date.now();
      // Pause only if not paused
      const { count } = await tx.game.updateMany({
        where: { id, pause: null },
        data: { pause: now },
      });
      if (!count) {
        const { pause } = await tx.game.findUniqueOrThrow({
          where: { id },
          select: { pause: true },
        });
        return Number(pause ?? 0);
      }

      await tx.logEntry.create({
        data: { gameId: id, hostId, action: "pause" },
      });
      return now;
    }),
  );
}

export async function resumeGame(id: Game["id"], hostId: Player["sessionId"]) {
  return retry(() =>
    prisma.$transaction(async (tx) => {
      const game = await tx.game.findUniqueOrThrow({
        where: { id },
        select: { id: true, pause: true },
      });
      if (game.pause == null) return null;

      const { count } = await tx.game.updateMany({
        where: { id: game.id, pause: game.pause },
        data: { pause: null },
      });
      if (!count) return null;

      // Incremement the timers only if the game was paused
      const increment = Date.now() - Number(game.pause);
      await tx.player.updateMany({
        where: { gameId: game.id },
        data: { timer: { increment } },
      });
      await tx.logEntry.create({
        data: {
          gameId: game.id,
          hostId,
          action: "pause",
          data: `${(increment / 1000).toFixed(1)}`,
        },
      });
      return null;
    }),
  );
}

export async function pickCard(
  playerId: Player["id"],
  gameCardOrPack: GameCard["id"] | Pack["index"],
  sessionId: Player["sessionId"] = null,
  board: Board = "main",
) {
  if (!(await prisma.player.count({ where: { id: playerId } })))
    return "Player";

  let game: Pick<Game, "id" | "round" | "roundCount"> & {
      players: { id: Player["id"] }[];
    },
    player: Pick<Player, "id" | "gameId" | "pick">;

  try {
    const txRes = await retry(() =>
      prisma.$transaction(async (tx) => {
        const { pick, game } = await tx.player.findUniqueOrThrow({
          where: { id: playerId },
          select: { pick: true, game: basicGame },
        });
        const packIdx = getPackIdx(game, game.players, { id: playerId });
        if (packIdx === -1) throw notPickable();

        // Pick w/o card
        if (typeof gameCardOrPack === "number") {
          if (gameCardOrPack !== packIdx) throw notPickable();
          if (
            await tx.gameCard.count({
              where: { gameId: game.id, packIdx, playerId: null },
            })
          )
            throw Object.assign(
              new Error("Attempting to skip pack with pickable cards"),
              { code: "PICK" },
            );
        }

        const moved = await tx.player.updateMany({
          where: { id: playerId, pick },
          data: { pick: { increment: 1 }, timer: null },
        });
        if (!moved.count) throw notPickable();

        // Pick w/ card
        if (typeof gameCardOrPack === "string") {
          const taken = await tx.gameCard.updateMany({
            where: {
              id: gameCardOrPack,
              gameId: game.id,
              packIdx,
              playerId: null,
            },
            data: { playerId, board },
          });
          if (!taken.count) throw notPickable();
        }

        return {
          game,
          player: { id: playerId, gameId: game.id, pick: pick + 1 },
        };
      }),
    );

    game = txRes.game;
    player = txRes.player;
  } catch (err: any) {
    // P2025 = Not found or not pickable
    if (err.code == "P2025") return "Card";
    throw err;
  }

  await retry(() =>
    prisma.logEntry.create({
      data: {
        gameId: game.id,
        sessionId,
        playerId,
        cardId: typeof gameCardOrPack === "string" ? gameCardOrPack : undefined,
        action: "pick",
        data: `${game.round}:${player.pick - 1}`,
      },
    }),
  );
  return { ...player, passingToId: getNextPlayerId(playerId, game) };
}

export async function gameExists(gameUrl: string | string[] | undefined) {
  if (!gameUrl || typeof gameUrl !== "string") {
    console.error(`Fetch game/player: Invalid gameURL (${gameUrl})`);
    return false;
  }

  const gameExists = await prisma.game.count({ where: { url: gameUrl } });
  if (!gameExists) console.error(`Fetch game: GameURL not found (${gameUrl})`);
  return !!gameExists;
}

/** Draft type of a game (undefined = no such game). */
export const getDraftType = (url: string) =>
  prisma.game
    .findUnique({ where: { url }, select: { type: true } })
    .then((game) => game?.type);

export const checkBan = (gameId: Game["id"], sessionId: Player["sessionId"]) =>
  prisma.ban
    .count({
      where: { sessionId, gameId },
      take: 1,
    })
    .then(Boolean);

export const checkBanOrLock = (
  gameId: Game["id"],
  sessionId: Player["sessionId"],
  checkLock = true,
) =>
  prisma.ban
    .count({
      where: checkLock
        ? {
            OR: [
              { gameId, sessionId: null },
              { gameId, sessionId },
            ],
          }
        : { gameId, sessionId },
      take: 1,
    })
    .then(Boolean);
