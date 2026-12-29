import type { Game, GameCard, Player } from "@prisma-gen/client";
import type {
  GameNamespace,
  GameServer,
} from "backend/controllers/game.socket.d";
import { BOT, rotoAnswerSeconds } from "assets/constants";
import prisma from "backend/libs/db";
import { metrics } from "backend/libs/metrics";
import serialized from "backend/libs/serialized";
import {
  RotoError,
  getPickDeadline,
  getRemaining,
  getRotoPickSeconds,
} from "backend/utils/roto/roto.utils";
import { isAutopicking } from "components/game/shared/roto.utils";
import validation from "types/game.validation";
import {
  autoPickFor,
  getRotoSnapshot,
  rotoPick,
  type NoAutoPick,
  type RotoPickResult,
} from "./roto.services";

// Live (in-memory) side of a rotisserie draft: the pick timers.
// Stored on globalThis so dev hot-reloads don't orphan running timers.

declare global {
  var __rotoTimers: Map<Game["id"], NodeJS.Timeout> | undefined;
  var __rotoAsking: Set<Game["id"]> | undefined;
  var __rotoServer: GameServer | undefined;
}
const timers = (globalThis.__rotoTimers ??= new Map());
/** Games waiting on a player's browser to say what to pick */
const asking = (globalThis.__rotoAsking ??= new Set());

const getNamespace = (url: Game["url"]): GameNamespace | undefined =>
  globalThis.__rotoServer?._nsps.get(`/game/${url}`);

// -- BROADCAST -- \\

export function broadcastClaim(
  io: GameNamespace,
  { gameId, autopickOff, timer, pause, ...claim }: RotoPickResult,
  actor: "human" | "bot" | "auto",
) {
  metrics.picksMade.inc({ actor });
  io.emit("updateClaim", {
    ...claim,
    remaining: getRemaining(timer, pause),
    paused: pause != null,
  });
  if (autopickOff)
    io.emit("updateAutopick", claim.playerId, false, "queueEmpty");
}

// -- TIMER -- \\

function disarmTimer(gameId: Game["id"]) {
  const timer = timers.get(gameId);
  if (timer) clearTimeout(timer);
  timers.delete(gameId);
}

/** (Re)schedule the pick for whoever is on the clock. */
async function armTimer(gameId: Game["id"], reset: boolean) {
  disarmTimer(gameId);

  const game = await getRotoSnapshot({ id: gameId });
  // Over (or gone): nothing left to time
  if (!game || game.type !== "rotisserie" || !game.current) return;
  const { current } = game;

  // The stored deadline is the player's own clock (discarded when asked to)
  let stored = reset ? null : current.timer;
  if (stored == null) {
    stored = getPickDeadline(game.timerBase, game.pause);
    if (stored !== current.timer)
      await prisma.player.update({
        where: { id: current.id },
        data: { timer: stored == null ? null : BigInt(stored) },
      });
  }
  // Players on autopick (and bots) pick after a short delay without touching
  // it, so switching autopick off hands back the rest of their clock
  const autoDeadline = isAutopicking(current)
    ? getPickDeadline(game.timerBase, game.pause, true)
    : null;
  const deadline =
    autoDeadline != null && (stored == null || autoDeadline < stored)
      ? autoDeadline
      : stored;
  if (deadline == null || game.pause != null) return;

  const clock = stored;
  const handle: NodeJS.Timeout = setTimeout(
    () => void onExpire(gameId, current.id, clock, handle),
    Math.max(deadline - Date.now(), 0),
  );
  timers.set(gameId, handle);
}

/** Ask an active player's browser(s) what to pick. */
async function askForPick(
  url: Game["url"],
  playerId: Player["id"],
  sessionId: Player["sessionId"],
  n: number,
): Promise<GameCard["id"] | undefined> {
  const sockets = [...(getNamespace(url)?.sockets.values() ?? [])].filter(
    (socket) => sessionId && socket.data.sessionId === sessionId,
  );
  if (!sockets.length) return undefined;

  return Promise.any(
    sockets.map(async (socket) => {
      const answer = await socket
        .timeout(rotoAnswerSeconds * 1000)
        .emitWithAck("requestPick", playerId, n);
      return validation.id.parse(answer);
    }),
  ).catch(() => undefined);
}

type Turn =
  | "stale"
  | "rearm"
  | { url: Game["url"]; ask: { sessionId: Player["sessionId"]; n: number } }
  | {
      url: Game["url"];
      result: RotoPickResult | NoAutoPick;
      actor: "bot" | "auto";
    };

/** Handle a player's clock running out. */
async function onExpire(
  gameId: Game["id"],
  playerId: Player["id"],
  /** The stored deadline when the timer was set */
  clock: number | null,
  handle: NodeJS.Timeout,
) {
  if (timers.get(gameId) === handle) timers.delete(gameId);
  // (Re-arm once the question is settled)
  if (asking.has(gameId)) return;

  try {
    // (Queued with players' picks, see rotoPick in roto.sockets, so the checks
    // below see any pick that got in first)
    let turn: Turn = await serialized(`pick:${gameId}`, async () => {
      // Ignore stale timers (pick was made, game paused, clock reset...)
      const game = await getRotoSnapshot({ id: gameId });
      if (!game?.current || game.current.id !== playerId || game.pause != null)
        return "stale";
      // The clock was changed after this timer was set: arm the stored one
      if (game.current.timer !== clock) return "rearm";
      // Autopick was switched off after this timer was set: their own clock runs
      const autopicking = isAutopicking(game.current);
      if (!autopicking && (clock == null || clock > Date.now())) return "rearm";

      // (The pick number keeps a stale timer from taking the next pick)
      const n = game.picksMade + 1;
      if (!autopicking)
        return { url: game.url, ask: { sessionId: game.current.sessionId, n } };
      return {
        url: game.url,
        result: await autoPickFor(playerId, { n }),
        actor: game.current.sessionId === BOT ? "bot" : "auto",
      };
    });
    if (turn === "stale") return;

    if (typeof turn === "object" && "ask" in turn) {
      const { url, ask } = turn;
      asking.add(gameId);
      try {
        // (Not holding the pick lock: they may still pick while being asked)
        const answer = await askForPick(url, playerId, ask.sessionId, ask.n);

        turn = await serialized(`pick:${gameId}`, async (): Promise<Turn> => {
          // They picked (or the game was paused) while being asked
          const game = await getRotoSnapshot({ id: gameId });
          if (
            game?.current?.id !== playerId ||
            game.picksMade + 1 !== ask.n ||
            game.pause != null
          )
            return "rearm";

          if (answer) {
            const result = await rotoPick(playerId, answer, {
              sessionId: ask.sessionId,
              n: ask.n,
            }).catch((err) => {
              // Their answer was just taken: pick for them instead
              if (err instanceof RotoError) return undefined;
              throw err;
            });
            if (result) return { url, result, actor: "auto" };
          }
          return {
            url,
            result: await autoPickFor(playerId, { n: ask.n }),
            actor: "auto",
          };
        });
      } finally {
        asking.delete(gameId);
      }
    }

    if (typeof turn === "object" && "result" in turn) {
      const { url, result, actor } = turn;
      if (typeof result === "string") {
        // No pick after all: back to the rest of their own clock
        await rearm(gameId);
        if (result === "queueEmpty")
          getNamespace(url)?.emit(
            "updateAutopick",
            playerId,
            false,
            "queueEmpty",
          );
        getNamespace(url)?.emit("updateTimer");
        return;
      }
      const io = getNamespace(url);
      if (io) broadcastClaim(io, result, actor);
    }
  } catch (err) {
    console.error(`Rotisserie auto-pick failed (game ${gameId})`, err);
    // Re-arm for whoever is up now, so a passing database error doesn't stop
    // the draft. (If the database is down, re-arming fails too: it restarts
    // when someone next connects, see ensureRunning)
  }
  await rearm(gameId);
}

/** Arm the timer for whoever is on the clock. */
async function rearm(gameId: Game["id"], resetTimer = false) {
  await serialized(`timer:${gameId}`, () => armTimer(gameId, resetTimer)).catch(
    (err) => console.error(`Rotisserie engine error (game ${gameId})`, err),
  );
}

/** After any change to the turn (or its clock): arm the timer for whoever is
 *  on the clock. Never throws.
 *  @param resetTimer Discard the stored deadline and start the pick clock over. */
export async function continueDraft(
  io: GameNamespace,
  gameId: Game["id"],
  resetTimer = false,
): Promise<void> {
  // (There's one server: timers use it to find the game's current namespace)
  globalThis.__rotoServer = io.server;
  await rearm(gameId, resetTimer);
}

/** Make sure a draft that's in progress has its timer running (e.g. after a
 *  server restart, when someone reconnects). */
export async function ensureRunning(
  io: GameNamespace,
  where: Parameters<typeof getRotoSnapshot>[0],
) {
  globalThis.__rotoServer = io.server;
  const game = await getRotoSnapshot(where);
  if (!game?.current) return;
  if (game.pause != null || timers.has(game.id) || asking.has(game.id)) return;
  if (getRotoPickSeconds(game.timerBase, isAutopicking(game.current)) > 0)
    await continueDraft(io, game.id);
}
