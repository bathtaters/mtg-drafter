import type { Game, GameCard, Player, Prisma } from "@prisma-gen/client";
import type { GameCardFull, PackFull, BasicPlayer } from "types/game";
import type {
  AutopickOffReason,
  ClaimUpdate,
  QueueSlot,
  RotoClock,
  RotoPick,
} from "types/roto";
import prisma from "backend/libs/db";
import retry from "backend/libs/retry";
import { shuffle } from "backend/libs/random";
import { BOT, retryDefaults } from "assets/constants";
import { adaptDbPlayer, UndoError } from "backend/utils/game/game.utils";
import { fullPlayer } from "backend/services/game/player.services";
import { revertPick } from "backend/services/game/game.services";
import {
  RotoError,
  assertRoto,
  getPickDeadline,
  getRemaining,
  toMs,
} from "backend/utils/roto/roto.utils";
import getAutopickCard from "components/base/services/autoPick.service";
import {
  getRotoState,
  getSeatAtPick,
  removePickedCard,
  resolveQueue,
  slotCards,
} from "components/game/shared/roto.utils";
import { livePicks } from "components/game/shared/game.utils";

type RotoPickOptions = {
  /** Session making the pick (null for server-made picks) */
  sessionId?: Player["sessionId"];
  /** Set when the host forced the pick */
  hostId?: Player["sessionId"];
  /** Host force-picks may run while paused */
  ignorePause?: boolean;
  /** Overall pick number the picker meant (rejects a pick that was already made) */
  n?: number;
};

/** Why `autoPickFor` didn't pick: the queue ran out (autopick switched itself
 *  off), or the player switched autopick off meanwhile */
export type NoAutoPick = AutopickOffReason | "autopickOff";

/** What a pick changed: the broadcast claim + the game id. */
export type RotoPickResult = Omit<ClaimUpdate, "remaining" | "paused"> & {
  gameId: Game["id"];
  /** Absolute deadline (ms) for the next picker, if timed */
  timer: number | null;
  /** When the game was paused (ms), if it is */
  pause: number | null;
  /** The pick used up the player's queue, which switched their autopick off */
  autopickOff: boolean;
};

/** `retry` for transactions that throw RotoError on purpose: those are normal
 *  rejections (not your turn, card taken...) that go straight back to the user. */
const rotoRetry = <T>(callback: () => Promise<T>) =>
  retry(callback, { ...retryDefaults, logRetry: undefined });

/** Timer length setting and pause time (ms) of a game. */
export const getTimerSettings = (gameId: Game["id"]) =>
  prisma.game
    .findUnique({
      where: { id: gameId },
      select: { timerBase: true, pause: true },
    })
    .then(
      (game) =>
        game && {
          timerBase: game.timerBase,
          pause: toMs(game.pause),
        },
    );

// -- SNAPSHOT -- \\

const snapshotSelect = {
  id: true,
  url: true,
  type: true,
  round: true,
  roundCount: true,
  pause: true,
  timerBase: true,
  players: {
    select: {
      id: true,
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
    timer: toMs(p.timer),
  }));
  const state = getRotoState(players, game);
  return {
    ...game,
    pause: toMs(game.pause),
    players,
    picksMade: state.picksMade,
    current: state.currentIdx < 0 ? null : players[state.currentIdx],
  };
}

// -- PICKING -- \\

/** The picker's queue after a pick (see removePickedCard), with which cards
 *  are taken read inside the pick's transaction. */
async function queueAfterPick(
  tx: Prisma.TransactionClient,
  gameId: Game["id"],
  queue: QueueSlot[],
  pickedCardId: GameCard["id"],
) {
  const ids = [...new Set(queue.flatMap(slotCards))];
  if (!ids.includes(pickedCardId)) return queue;
  const taken = await tx.gameCard.findMany({
    where: { id: { in: ids }, gameId, playerId: { not: null } },
    select: { id: true },
  });
  const takenIds = new Set(taken.map(({ id }) => id));
  return removePickedCard(queue, pickedCardId, (id) => takenIds.has(id));
}

/** Log autopick switching itself off once the player's queue ran out. */
const logQueueEmpty = (
  tx: Prisma.TransactionClient,
  gameId: Game["id"],
  playerId: Player["id"],
) =>
  tx.logEntry.create({
    data: {
      gameId,
      playerId,
      action: "settings",
      data: JSON.stringify({ autopick: false, reason: "queueEmpty" }),
    },
  });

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
    n,
  }: RotoPickOptions = {},
): Promise<RotoPickResult> =>
  rotoRetry(() =>
    prisma.$transaction(async (tx) => {
      const seat = await tx.player.findUnique({
        where: { id: playerId },
        select: { queue: true, game: { select: snapshotSelect } },
      });
      if (!seat) throw new RotoError("Player not found");

      const { game } = seat;
      assertRoto(game);

      const state = getRotoState(game.players, game);
      if (!state.started) throw new RotoError("The draft has not started");
      if (state.ended) throw new RotoError("The draft is over");
      const current = game.players[state.currentIdx];
      if (current.id !== playerId) throw new RotoError("It is not your turn");
      if (n != null && n !== state.picksMade + 1)
        throw new RotoError("That pick was already made");
      if (game.pause != null && !ignorePause)
        throw new RotoError("The game is paused");

      // Take the turn: compare-and-set on the pick counter, so two racing picks
      // for the same turn can never both succeed
      const turn = await tx.player.updateMany({
        where: { id: playerId, pick: current.pick },
        data: { pick: { increment: 1 }, timer: null },
      });
      if (!turn.count) throw new RotoError("It is not your turn");

      // Claim the card (only succeeds if nobody has it yet)
      const claimed = await tx.gameCard.updateMany({
        where: { id: gameCardId, gameId: game.id, playerId: null },
        data: { playerId, board: "main" },
      });
      if (!claimed.count)
        throw new RotoError("Card was already picked or does not exist");

      const newPick = current.pick + 1;
      const players = game.players.map((p) =>
        p.id === playerId ? { ...p, pick: newPick } : p,
      );
      const next = getRotoState(players, game);
      const nextPlayerId = next.ended ? null : players[next.currentIdx].id;

      // (The runtime shortens it for autopick seats)
      const timer = nextPlayerId
        ? getPickDeadline(game.timerBase, game.pause)
        : null;
      if (nextPlayerId && timer)
        await tx.player.update({
          where: { id: nextPlayerId },
          data: { timer: BigInt(timer) },
        });

      // Autopick stops once a pick has used up the queue (it doesn't guess
      // for players who queued what they want)
      const queue = seat.queue as QueueSlot[];
      const remaining = await queueAfterPick(tx, game.id, queue, gameCardId);
      const changed = remaining !== queue;
      const autopickOff =
        changed &&
        !remaining.length &&
        current.autopick &&
        current.sessionId !== BOT;
      if (changed)
        await tx.player.update({
          where: { id: playerId },
          data: { queue: remaining, ...(autopickOff && { autopick: false }) },
        });
      if (autopickOff) await logQueueEmpty(tx, game.id, playerId);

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
            // (The host ends the draft once every pick is made)
            data: next.ended ? "DONE" : `${next.round}`,
          },
        });
      }

      return {
        gameId: game.id,
        gameCardId,
        playerId,
        pick: newPick,
        n: state.picksMade + 1,
        round: next.round,
        nextPlayerId,
        timer,
        pause: toMs(game.pause),
        autopickOff,
      };
    }),
  );

/** Pick for a player automatically: first available card in their queue
 *  (falling back through backups), otherwise the best card for their colors.
 *  A player on autopick whose queue has run dry isn't picked for (a guess
 *  could cost them a card they wanted): their autopick is switched off, their
 *  queue cleared, and "queueEmpty" returned. Host force-picks always pick. */
export async function autoPickFor(
  playerId: Player["id"],
  options: RotoPickOptions = {},
): Promise<RotoPickResult | NoAutoPick> {
  const player = await prisma.player.findUnique({
    where: { id: playerId },
    select: {
      gameId: true,
      sessionId: true,
      autopick: true,
      queue: true,
      cards: {
        select: { id: true, board: true, card: { select: autopickCard } },
      },
    },
  });
  if (!player) throw new RotoError("Player not found");

  const slots = player.queue as QueueSlot[];
  const queuedIds = [...new Set(slots.flatMap(slotCards))];
  const open = new Set(
    (
      await prisma.gameCard.findMany({
        where: { id: { in: queuedIds }, gameId: player.gameId, playerId: null },
        select: { id: true },
      })
    ).map(({ id }) => id),
  );

  let cardId = resolveQueue(slots, (id) => !open.has(id))?.card;
  if (
    !cardId &&
    slots.length &&
    !options.hostId &&
    player.autopick &&
    player.sessionId !== BOT
  ) {
    // (Unless they switched autopick off or edited their queue meanwhile)
    const outcome = await retry(() =>
      prisma.$transaction(async (tx): Promise<NoAutoPick | "edited"> => {
        const now = await tx.player.findUnique({
          where: { id: playerId },
          select: { autopick: true, queue: true },
        });
        if (!now?.autopick) return "autopickOff";
        if (JSON.stringify(now.queue) !== JSON.stringify(slots))
          return "edited";
        await tx.player.update({
          where: { id: playerId },
          data: { autopick: false, queue: [] },
        });
        await logQueueEmpty(tx, player.gameId, playerId);
        return "queueEmpty";
      }),
    );
    if (outcome === "edited") return autoPickFor(playerId, options);
    return outcome;
  }
  if (!cardId) {
    const pool = await prisma.gameCard.findMany({
      where: { gameId: player.gameId, playerId: null },
      orderBy: { id: "asc" }, // (The client breaks ties the same way)
      select: { id: true, board: true, card: { select: autopickCard } },
    });
    // (Only the card fields the scorer reads are loaded, hence the casts)
    cardId = getAutopickCard(
      { cards: pool } as unknown as PackFull,
      player.cards as unknown as GameCardFull[],
    )?.id;
  }
  if (!cardId) throw new RotoError("No cards left to pick");

  return rotoPick(playerId, cardId, options);
}

// -- UNDO -- \\

/** Undo the last pick made by a person (bot picks since then are undone too):
 *  they get a new turn and reset clock, and their autopick is disabled.
 *  @param pick The overall pick number the host meant to undo */
export const undoRotoPick = (
  gameId: Game["id"],
  pick: number,
  hostId: Player["sessionId"],
) =>
  rotoRetry(() =>
    prisma.$transaction(async (tx) => {
      const game = await tx.game.findUnique({
        where: { id: gameId },
        select: snapshotSelect,
      });
      assertRoto(game);

      const state = getRotoState(game.players, game);
      if (!state.started) throw new RotoError("The draft has not started");
      if (game.round > game.roundCount + 1)
        throw new RotoError("The draft is over");
      if (!state.picksMade) throw new UndoError("No pick to undo");
      if (pick !== state.picksMade)
        throw new UndoError("That pick was already undone");

      // Walk back through bot picks to the last pick made by a person
      const seats = game.players.length;
      const roundOf = (n: number) => Math.floor((n - 1) / seats) + 1;
      const undo: { seat: (typeof game.players)[number]; n: number }[] = [];
      for (let n = state.picksMade; n > 0; n--) {
        const seat = game.players[getSeatAtPick(n - 1, seats)];
        undo.push({ seat, n });
        if (seat.sessionId !== BOT) break;
      }
      const { seat: player, n } = undo[undo.length - 1];
      if (player.sessionId === BOT)
        throw new RotoError("No pick by a person to undo");

      const counters = new Map(game.players.map(({ id, pick }) => [id, pick]));
      for (const step of undo) {
        const counter = counters.get(step.seat.id)!;
        const data = `${roundOf(step.n)}:${step.n}` as const;
        await revertPick(tx, game.id, step.seat.id, counter, data, hostId);
        counters.set(step.seat.id, counter - 1);
      }

      // The turn goes back to them
      const current = game.players[state.currentIdx];
      if (current && current.id !== player.id)
        await tx.player.update({
          where: { id: current.id },
          data: { timer: null },
        });
      const timer = getPickDeadline(game.timerBase, game.pause);
      const autopickOff = player.autopick;
      await tx.player.update({
        where: { id: player.id },
        data: {
          timer: timer == null ? null : BigInt(timer),
          ...(autopickOff && { autopick: false }),
        },
      });
      if (autopickOff)
        await tx.logEntry.create({
          data: {
            gameId,
            playerId: player.id,
            sessionId: hostId,
            hostId,
            action: "settings",
            data: JSON.stringify({ autopick: false }),
          },
        });

      const round = roundOf(n);
      if (round !== game.round)
        await tx.game.update({ where: { id: gameId }, data: { round } });

      return { playerId: player.id, n, autopickOff };
    }),
  );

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
  if (seat.autopick === enabled) return false; // (Nothing to change or log)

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
  return true; // (The setting changed)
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
  await rotoRetry(() =>
    prisma.$transaction(async (tx) => {
      // (Read in the transaction, so seats can't be reordered or emptied meanwhile)
      const game = await tx.game.findUnique({
        where: { id: gameId },
        select: {
          type: true,
          round: true,
          timerBase: true,
          pause: true,
          players: {
            select: { id: true, sessionId: true },
            orderBy: { index: "asc" },
          },
        },
      });
      assertRoto(game);
      if (game.round !== 0)
        throw new RotoError("The draft has already started");
      if (!game.players.length || game.players.some((p) => !p.sessionId))
        throw new RotoError("Every seat must be filled before starting");

      // Guarded so a double-click can't restart a draft in progress
      const started = await tx.game.updateMany({
        where: { id: gameId, round: 0 },
        data: { round: 1 },
      });
      if (!started.count) throw new RotoError("The draft has already started");

      const first = game.players[0].id;
      const timer = getPickDeadline(game.timerBase, game.pause);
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
  return 1;
}

/** End a draft once every pick is made (the host's call): the round moves one
 *  past "all picks made". */
export async function endRoto(gameId: Game["id"], hostId: Game["hostId"]) {
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    select: { type: true, round: true, roundCount: true },
  });
  assertRoto(game);
  const picksDone = game.roundCount + 1;
  if (game.round !== picksDone)
    throw new RotoError(
      game.round > picksDone
        ? "The draft has already ended"
        : "Every pick must be made before ending the draft",
    );

  const round = picksDone + 1;
  await rotoRetry(() =>
    prisma.$transaction(async (tx) => {
      // Guarded so a double-click doesn't log it twice
      const ended = await tx.game.updateMany({
        where: { id: gameId, round: picksDone },
        data: { round },
      });
      if (!ended.count) throw new RotoError("The draft has already ended");
      await tx.logEntry.create({
        data: { gameId, hostId, action: "round", data: "END" },
      });
    }),
  );
  return round;
}

/** Rewrite seat order (before the draft starts). `playerIds` lists every
 *  player of the game, first seat first. */
export async function setOrder(
  gameId: Game["id"],
  playerIds: Player["id"][],
  hostId: Game["hostId"],
) {
  await rotoRetry(() =>
    prisma.$transaction(async (tx) => {
      // (Read in the transaction, so the draft can't start meanwhile)
      const game = await tx.game.findUnique({
        where: { id: gameId },
        select: {
          type: true,
          round: true,
          players: { select: { id: true, name: true } },
        },
      });
      assertRoto(game);
      if (game.round !== 0)
        throw new RotoError("Seat order cannot change after the draft starts");

      const names = new Map(game.players.map(({ id, name }) => [id, name]));
      if (
        playerIds.length !== names.size ||
        new Set(playerIds).size !== names.size ||
        !playerIds.every((id) => names.has(id))
      )
        throw new RotoError("Seat order must list every player exactly once");

      // (gameId, index) is unique: park everyone out of range first, then assign.
      const count = playerIds.length;
      for (const [i, id] of playerIds.entries())
        await tx.player.update({ where: { id }, data: { index: count + i } });
      for (const [i, id] of playerIds.entries())
        await tx.player.update({ where: { id }, data: { index: i } });
      await tx.logEntry.create({
        data: {
          gameId,
          hostId,
          action: "settings",
          data: JSON.stringify({
            seatOrder: playerIds.map((id) => names.get(id)).join(" > "),
          }),
        },
      });
    }),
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
  game: Pick<Game, "round" | "roundCount"> & { pause: number | bigint | null },
  players: Pick<BasicPlayer, "id" | "pick">[],
): Promise<RotoClock | null> {
  const { currentIdx } = getRotoState(players, game);
  if (currentIdx < 0) return null;

  const playerId = players[currentIdx].id;
  const seat = await prisma.player.findUnique({
    where: { id: playerId },
    select: { timer: true },
  });
  const pause = game.pause == null ? null : Number(game.pause);
  const remaining = getRemaining(toMs(seat?.timer ?? null), pause);
  return remaining == null
    ? null
    : { playerId, remaining, paused: pause != null };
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
  return livePicks(entries).flatMap(({ cardId, playerId, data }) =>
    cardId && playerId
      ? // data is "round:overall"
        [{ cardId, playerId, n: Number(data?.split(":")[1]) }]
      : [],
  );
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
    include: fullPlayer,
  });
  if (!player) return { player: null, queue: undefined };

  // The queue is sent separately, not as part of the player
  const { queue, ...rest } = player;
  return { player: adaptDbPlayer(rest) ?? null, queue: queue as QueueSlot[] };
}
