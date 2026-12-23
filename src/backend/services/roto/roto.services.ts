import type { DraftType, Game, GameCard, Player } from "@prisma/client";
import { Prisma } from "@prisma/client";
import type { GameCardFull, PackFull, BasicPlayer } from "types/game";
import type { RotoClock, RotoPick } from "types/roto";
import prisma from "backend/libs/db";
import retry from "backend/libs/retry";
import { shuffle } from "backend/libs/random";
import { BOT, retryDefaults } from "assets/constants";
import { adaptDbPlayer } from "backend/utils/game/game.utils";
import {
  RotoError,
  getPickDeadline,
  isAutopicking,
  rowsToSlots,
  slotRowIdsContaining,
} from "backend/utils/roto/roto.utils";
import { getQueueSlots } from "./roto.queue.services";
import getAutopickCard from "components/base/services/autoPick.service";
import { getRotoState, resolveQueue } from "components/game/shared/roto.utils";

export type RotoPickOptions = {
  /** Session making the pick (null for server-made picks) */
  sessionId?: Player["sessionId"];
  /** Set when the host forced the pick */
  hostId?: Player["sessionId"];
  /** Host force-picks may run while paused */
  ignorePause?: boolean;
};

export type RotoPickResult = {
  gameId: Game["id"];
  gameCardId: GameCard["id"];
  playerId: Player["id"];
  pick: number;
  /** Overall pick number (1-based) */
  pickNumber: number;
  round: number;
  ended: boolean;
  nextPlayerId: Player["id"] | null;
  /** Absolute deadline (ms) of the next picker, if timed */
  timer: number | null;
};

/** `retry` for transactions that throw RotoError on purpose: those are normal
 *  rejections (not your turn, card taken...), so don't log them as warnings. */
const rotoRetry = <T>(callback: () => Promise<T>) =>
  retry(callback, {
    ...retryDefaults,
    logRetry: (msg, ...rest) =>
      !String(msg).includes("not in retry codes") && console.warn(msg, ...rest),
  });

// -- DRAFT TYPE LOOKUP (a game's type never changes, so cache by url) -- \\

const MAX_CACHED = 1000;
const typeCache = new Map<string, DraftType | null>();

export async function getDraftType(url: string) {
  if (typeCache.has(url)) return typeCache.get(url);
  const game = await prisma.game.findUnique({
    where: { url },
    select: { type: true },
  });
  if (!game) return undefined;

  if (typeCache.size >= MAX_CACHED)
    typeCache.delete(typeCache.keys().next().value as string);
  typeCache.set(url, game.type);
  return game.type;
}

/** Timer length setting and pause time (ms) of a game. */
export const getGameClock = (gameId: Game["id"]) =>
  prisma.game
    .findUnique({
      where: { id: gameId },
      select: { timerBase: true, pause: true },
    })
    .then(
      (game) =>
        game && {
          timerBase: game.timerBase,
          pause: game.pause == null ? null : Number(game.pause),
        },
    );

// -- SNAPSHOT -- \\

const snapshotSelect = {
  id: true,
  url: true,
  type: true,
  hostId: true,
  round: true,
  roundCount: true,
  pause: true,
  timerBase: true,
  players: {
    select: {
      id: true,
      name: true,
      sessionId: true,
      pick: true,
      timer: true,
      autopick: true,
    },
    orderBy: { index: "asc" as const },
  },
};

/** Current game + seat-ordered players + whose turn it is. */
export async function getRotoSnapshot(
  where: { id: Game["id"] } | { url: Game["url"] },
) {
  const game = await prisma.game.findUnique({ where, select: snapshotSelect });
  if (!game) return null;
  const players = game.players.map((p) => ({
    ...p,
    timer: p.timer == null ? null : Number(p.timer),
  }));
  const state = getRotoState(players, game);
  return {
    ...game,
    pause: game.pause == null ? null : Number(game.pause),
    players,
    state,
    current: state.currentIdx < 0 ? null : players[state.currentIdx],
  };
}

// -- PICKING -- \\

/** The card fields the auto-pick scorer reads (keeps the pool query light). */
const autopickCard = {
  uuid: true,
  name: true,
  rarity: true,
  manaValue: true,
  types: true,
  colors: true,
} as const;

/** Make a pick for the player on the clock. Everything (turn check, claim,
 *  counters, next timer, queue cleanup, log) happens in one transaction. */
export const rotoPick = (
  playerId: Player["id"],
  gameCardId: GameCard["id"],
  {
    sessionId = null,
    hostId = null,
    ignorePause = false,
  }: RotoPickOptions = {},
): Promise<RotoPickResult> =>
  rotoRetry(() =>
    prisma.$transaction(
      async (tx) => {
        const seat = await tx.player.findUnique({
          where: { id: playerId },
          select: { gameId: true },
        });
        if (!seat) throw new RotoError("Player not found");

        const game = await tx.game.findUniqueOrThrow({
          where: { id: seat.gameId },
          select: {
            id: true,
            type: true,
            round: true,
            roundCount: true,
            pause: true,
            timerBase: true,
            players: {
              select: { id: true, pick: true, autopick: true, sessionId: true },
              orderBy: { index: "asc" },
            },
          },
        });
        if (game.type !== "rotisserie")
          throw new RotoError("This is not a rotisserie draft");

        const state = getRotoState(game.players, game);
        if (!state.started)
          throw new RotoError("The draft has not started", true);
        if (state.ended) throw new RotoError("The draft is over", true);
        if (game.players[state.currentIdx].id !== playerId)
          throw new RotoError("It is not your turn", true);
        if (game.pause != null && !ignorePause)
          throw new RotoError("The game is paused", true);

        // Take the turn: compare-and-set on the pick counter, so two racing picks
        // for the same turn can never both succeed (whatever the isolation level)
        const turn = await tx.player.updateMany({
          where: { id: playerId, pick: game.players[state.currentIdx].pick },
          data: { pick: { increment: 1 }, timer: null },
        });
        if (!turn.count) throw new RotoError("It is not your turn", true);

        // Claim the card (only succeeds if nobody has it yet)
        const claimed = await tx.gameCard.updateMany({
          where: { id: gameCardId, gameId: game.id, playerId: null },
          data: { playerId, board: "main" },
        });
        if (!claimed.count)
          throw new RotoError(
            "Card was already picked or does not exist",
            true,
          );

        const newPick = game.players[state.currentIdx].pick + 1;
        const players = game.players.map((p) =>
          p.id === playerId ? { ...p, pick: newPick } : p,
        );
        const next = getRotoState(players, game);
        const nextPlayerId = next.ended ? null : players[next.currentIdx].id;

        // Start the next picker's clock
        const timer = nextPlayerId
          ? getPickDeadline(
              game.timerBase,
              game.pause,
              undefined,
              isAutopicking(players[next.currentIdx]),
            )
          : null;
        if (nextPlayerId && timer)
          await tx.player.update({
            where: { id: nextPlayerId },
            data: { timer: BigInt(timer) },
          });

        // Picked card satisfies any queue slot containing it
        const rows = await tx.queuedCard.findMany({
          where: { playerId },
          select: { id: true, order: true, parentId: true, cardId: true },
        });
        const satisfied = slotRowIdsContaining(rows, gameCardId);
        if (satisfied.length)
          await tx.queuedCard.deleteMany({ where: { id: { in: satisfied } } });

        await tx.logEntry.create({
          data: {
            gameId: game.id,
            sessionId,
            hostId,
            playerId,
            cardId: gameCardId,
            action: "pick",
            data: `${state.round}:${state.picksMade + 1}`,
          },
        });
        if (next.round !== game.round) {
          await tx.game.update({
            where: { id: game.id },
            data: { round: next.round },
          });
          await tx.logEntry.create({
            data: {
              gameId: game.id,
              action: "round",
              data: next.ended ? "END" : `${next.round}`,
            },
          });
        }

        return {
          gameId: game.id,
          gameCardId,
          playerId,
          pick: newPick,
          pickNumber: state.picksMade + 1,
          round: next.round,
          ended: next.ended,
          nextPlayerId,
          timer,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    ),
  );

/** Pick for a player automatically: first available card in their queue
 *  (falling back through backups), otherwise the best card for their colors. */
export async function autoPickFor(
  playerId: Player["id"],
  options: RotoPickOptions = {},
) {
  const player = await prisma.player.findUnique({
    where: { id: playerId },
    select: {
      gameId: true,
      cards: {
        select: { id: true, board: true, card: { select: autopickCard } },
      },
    },
  });
  if (!player) throw new RotoError("Player not found");

  const slots = rowsToSlots(
    await prisma.queuedCard.findMany({
      where: { playerId },
      select: { id: true, order: true, parentId: true, cardId: true },
    }),
  );
  const queuedIds = [
    ...new Set(slots.flatMap(({ card, backups }) => [card, ...backups])),
  ];
  const open = new Set(
    (
      await prisma.gameCard.findMany({
        where: { id: { in: queuedIds }, gameId: player.gameId, playerId: null },
        select: { id: true },
      })
    ).map(({ id }) => id),
  );

  let cardId = resolveQueue(slots, (id) => !open.has(id)).pick?.card;
  if (!cardId) {
    const pool = await prisma.gameCard.findMany({
      where: { gameId: player.gameId, playerId: null },
      select: { id: true, board: true, card: { select: autopickCard } },
    });
    cardId = getAutopickCard(
      { cards: pool } as unknown as PackFull,
      player.cards as unknown as GameCardFull[],
    )?.id;
  }
  if (!cardId) throw new RotoError("No cards left to pick");

  return rotoPick(playerId, cardId, options);
}

// -- AUTOPICK MODE -- \\

/** Switch a seat's autopick mode (the pick clock shrinks to a few seconds).
 *  Bots already pick instantly, so they can't be toggled. */
export async function setAutopick(
  playerId: Player["id"],
  enabled: boolean,
  {
    sessionId = null,
    hostId = null,
  }: Pick<RotoPickOptions, "sessionId" | "hostId"> = {},
) {
  const seat = await prisma.player.findUnique({
    where: { id: playerId },
    select: { gameId: true, sessionId: true, autopick: true },
  });
  if (!seat) throw new RotoError("Player not found");
  if (seat.sessionId === BOT) throw new RotoError("Bots always autopick");

  await retry(() =>
    prisma.$transaction([
      prisma.player.update({
        where: { id: playerId },
        data: { autopick: enabled },
      }),
      prisma.logEntry.create({
        data: {
          gameId: seat.gameId,
          playerId,
          sessionId,
          hostId,
          action: "settings",
          data: JSON.stringify({ autopick: enabled }),
        },
      }),
    ]),
  );
  return {
    id: playerId,
    gameId: seat.gameId,
    autopick: enabled,
    changed: seat.autopick !== enabled,
  };
}

/** Turn autopick off when a seat changes hands (the setting belongs to the
 *  person, like their queue). Returns whether it had been on. */
export const clearAutopick = (playerId: Player["id"]) =>
  prisma.player
    .updateMany({
      where: { id: playerId, autopick: true },
      data: { autopick: false },
    })
    .then(({ count }) => count > 0);

// -- STARTING & SEAT ORDER -- \\

/** Begin the draft: round 1, every pick counter at 1, first picker's clock set. */
export async function startRoto(gameId: Game["id"], hostId: Game["hostId"]) {
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    select: {
      type: true,
      round: true,
      timerBase: true,
      pause: true,
      players: {
        select: { id: true, sessionId: true, autopick: true },
        orderBy: { index: "asc" },
      },
    },
  });
  if (!game || game.type !== "rotisserie")
    throw new RotoError("This is not a rotisserie draft");
  if (game.round !== 0) throw new RotoError("The draft has already started");
  if (!game.players.length || game.players.some((p) => !p.sessionId))
    throw new RotoError("Every seat must be filled before starting");

  const first = game.players[0].id;
  const timer = getPickDeadline(
    game.timerBase,
    game.pause,
    undefined,
    isAutopicking(game.players[0]),
  );

  await rotoRetry(() =>
    prisma.$transaction(async (tx) => {
      // Guarded so a double-click can't restart a draft in progress
      const started = await tx.game.updateMany({
        where: { id: gameId, round: 0 },
        data: { round: 1 },
      });
      if (!started.count) throw new RotoError("The draft has already started");

      await tx.player.updateMany({ where: { gameId }, data: { pick: 1 } });
      if (timer)
        await tx.player.update({
          where: { id: first },
          data: { timer: BigInt(timer) },
        });
      await tx.logEntry.create({
        data: { gameId, hostId, action: "round", data: "1" },
      });
    }),
  );
  return { round: 1, firstPlayerId: first, timer };
}

/** Rewrite seat order (before the draft starts). `playerIds` lists every
 *  player of the game, first seat first. */
export async function setOrder(
  gameId: Game["id"],
  playerIds: Player["id"][],
  hostId: Game["hostId"],
) {
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    select: {
      type: true,
      round: true,
      players: { select: { id: true, name: true } },
    },
  });
  if (!game || game.type !== "rotisserie")
    throw new RotoError("This is not a rotisserie draft");
  if (game.round !== 0)
    throw new RotoError("Seat order cannot change after the draft starts");

  const known = new Set(game.players.map(({ id }) => id));
  if (
    playerIds.length !== known.size ||
    new Set(playerIds).size !== known.size ||
    !playerIds.every((id) => known.has(id))
  )
    throw new RotoError("Seat order must list every player exactly once");

  const names = new Map(game.players.map(({ id, name }) => [id, name]));
  const count = playerIds.length;

  // (gameId, index) is unique: park everyone out of range first, then assign.
  await retry(() =>
    prisma.$transaction([
      ...playerIds.map((id, i) =>
        prisma.player.update({ where: { id }, data: { index: count + i } }),
      ),
      ...playerIds.map((id, i) =>
        prisma.player.update({ where: { id }, data: { index: i } }),
      ),
      prisma.logEntry.create({
        data: {
          gameId,
          hostId,
          action: "settings",
          data: JSON.stringify({
            seatOrder: playerIds.map((id) => names.get(id) ?? "?").join(" > "),
          }),
        },
      }),
    ]),
  );
  return playerIds;
}

export async function shuffleOrder(gameId: Game["id"], hostId: Game["hostId"]) {
  const players = await prisma.player.findMany({
    where: { gameId },
    select: { id: true },
  });
  return setOrder(gameId, shuffle(players.map(({ id }) => id)), hostId);
}

// -- GAME PROPS -- \\

/** The running pick clock (null when untimed, not started or finished).
 *  Takes the already-loaded game + seat-ordered players to save a query. */
export async function getRotoClock(
  game: Pick<Game, "round" | "roundCount">,
  players: Pick<BasicPlayer, "id" | "pick">[],
): Promise<RotoClock | null> {
  const { currentIdx } = getRotoState(players, game);
  if (currentIdx < 0) return null;

  const playerId = players[currentIdx].id;
  const seat = await prisma.player.findUnique({
    where: { id: playerId },
    select: { timer: true },
  });
  return seat?.timer == null ? null : { playerId, timer: Number(seat.timer) };
}

/** Every completed pick in draft order (pick numbers come from the pick log). */
export async function getRotoPicks(gameId: Game["id"]): Promise<RotoPick[]> {
  const entries = await prisma.logEntry.findMany({
    where: {
      gameId,
      action: "pick",
      cardId: { not: null },
      playerId: { not: null },
    },
    select: { cardId: true, playerId: true, data: true },
    orderBy: [{ time: "asc" }, { id: "asc" }],
  });
  return entries.map(({ cardId, playerId, data }, i) => ({
    cardId: cardId as string,
    playerId: playerId as string,
    // data is "round:overall"; fall back to log order
    n: Number(data?.split(":")[1]) || i + 1,
  }));
}

/** Player + cards + private queue for a roto game's page props. Timers are
 *  maintained by the roto engine, so they're returned as stored. */
export async function getRotoPlayer(
  sessionId: Player["sessionId"],
  players: BasicPlayer[],
) {
  const seat = players.find((p) => sessionId && p.sessionId === sessionId);
  if (!seat) return { player: null, queue: undefined };

  const player = await prisma.player.findUnique({
    where: { id: seat.id },
    include: {
      cards: {
        include: {
          card: { include: { otherFaces: { include: { card: true } } } },
        },
      },
    },
  });
  return {
    player: adaptDbPlayer(player) ?? null,
    queue: player ? await getQueueSlots(player.id) : undefined,
  };
}
