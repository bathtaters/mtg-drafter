import type { Game, Player } from "@prisma/client";
import type { GameNamespace } from "backend/controllers/game.socket.d";
import type { ClaimUpdate } from "types/roto";
import prisma from "backend/libs/db";
import { metrics } from "backend/libs/metrics";
import {
  RotoError,
  getPickDeadline,
  getRotoPickSeconds,
} from "backend/utils/roto/roto.utils";
import {
  autoPickFor,
  getRotoSnapshot,
  type RotoPickResult,
} from "./roto.services";
import { BOT } from "assets/constants";

// Live (in-memory) side of a rotisserie draft: pick timers + bot turns.
// Stored on globalThis so dev hot-reloads don't orphan running timers.

type Flight = { rerun: boolean; reset: boolean; done: Promise<void> };
type Failures = { count: number; last: number };
type Recovery = { timeout: NodeJS.Timeout; reset: boolean };

declare global {
  var __rotoTimers: Map<Game["id"], NodeJS.Timeout> | undefined;
  var __rotoFlights: Map<Game["id"], Flight> | undefined;
  var __rotoFailures: Map<Game["id"], Failures> | undefined;
  var __rotoRecoveries: Map<Game["id"], Recovery> | undefined;
}
const timers = (globalThis.__rotoTimers ??= new Map());
const flights = (globalThis.__rotoFlights ??= new Map());
const failures = (globalThis.__rotoFailures ??= new Map());
const recoveries = (globalThis.__rotoRecoveries ??= new Map());

/** Wait this long past a deadline so a pick sent right at 0:00 still counts. */
const GRACE_MS = 1000;
/** Safety cap on consecutive bot picks in one pass. */
const MAX_BOT_PICKS = 10_000;
/** Delays (ms) before re-trying after the engine fails to advance the draft. */
const RECOVER_DELAYS = [1000, 3000, 10_000, 30_000, 60_000];
/** Failures this far apart are unrelated: start counting from zero again. */
const FAILURE_WINDOW_MS = 5 * 60 * 1000;

// -- BROADCAST -- \\

export function broadcastClaim(
  io: GameNamespace,
  result: RotoPickResult,
  actor: "human" | "bot" | "auto",
) {
  failures.delete(result.gameId); // The draft is moving
  metrics.picksMade.inc({ actor });
  const claim: ClaimUpdate = {
    gameCardId: result.gameCardId,
    playerId: result.playerId,
    pick: result.pick,
    n: result.pickNumber,
    round: result.round,
    nextPlayerId: result.nextPlayerId,
    timer: result.timer,
    now: Date.now(),
  };
  io.emit("updateClaim", claim);
}

// -- TIMER -- \\
// (Only called from inside continueDraft, which runs one at a time per game.)

function disarmTimer(gameId: Game["id"]) {
  const timer = timers.get(gameId);
  if (timer) clearTimeout(timer);
  timers.delete(gameId);
}

/** (Re)schedule the auto-pick for whoever is on the clock.
 *  @param reset Discard the stored deadline and start the pick clock over. */
async function armTimer(io: GameNamespace, gameId: Game["id"], reset: boolean) {
  disarmTimer(gameId);

  const game = await getRotoSnapshot({ id: gameId });
  if (!game || game.type !== "rotisserie" || !game.current) return;
  const { current } = game;

  let deadline = reset ? null : current.timer;
  if (deadline == null) {
    deadline = getPickDeadline(game.timerBase, game.pause);
    if (deadline !== current.timer)
      await prisma.player.update({
        where: { id: current.id },
        data: { timer: deadline == null ? null : BigInt(deadline) },
      });
  }
  if (deadline == null || game.pause != null || current.sessionId === BOT)
    return;

  const handle: NodeJS.Timeout = setTimeout(
    () => void onExpire(io, gameId, current.id, deadline, handle),
    Math.max(deadline - Date.now(), 0) + GRACE_MS,
  );
  timers.set(gameId, handle);
}

async function onExpire(
  io: GameNamespace,
  gameId: Game["id"],
  playerId: Player["id"],
  deadline: number,
  handle: NodeJS.Timeout,
) {
  if (timers.get(gameId) === handle) timers.delete(gameId);
  try {
    // Ignore stale timers (pick was made, game paused, clock reset...)
    const game = await getRotoSnapshot({ id: gameId });
    if (
      !game?.current ||
      game.current.id !== playerId ||
      game.current.timer !== deadline ||
      game.pause != null
    )
      return;

    const result = await autoPickFor(playerId);
    broadcastClaim(io, result, "auto");
  } catch (err) {
    return recover(io, gameId, err);
  }
  await continueDraft(io, gameId);
}

// -- BOTS -- \\

/** While a bot is on the clock, pick for it. */
async function runBots(io: GameNamespace, gameId: Game["id"]) {
  for (let i = 0; i < MAX_BOT_PICKS; i++) {
    const game = await getRotoSnapshot({ id: gameId });
    if (!game?.current || game.current.sessionId !== BOT || game.pause != null)
      return;

    broadcastClaim(io, await autoPickFor(game.current.id), "bot");
  }
}

// -- COMBINED -- \\

/** The engine failed to advance the draft: try again shortly (a few times),
 *  otherwise leave it for the host / the next reconnect to restart. */
function recover(
  io: GameNamespace,
  gameId: Game["id"],
  err: unknown,
  reset = false,
) {
  // Lost a race with a human/host pick, a pause...: nothing is wrong, just look again
  if (err instanceof RotoError && err.stale) {
    void continueDraft(io, gameId, reset);
    return;
  }

  // A retry is already waiting: fold this one into it
  const pending = recoveries.get(gameId);
  if (pending) {
    pending.reset ||= reset;
    return;
  }

  const now = Date.now();
  const prev = failures.get(gameId);
  const count =
    (prev && now - prev.last < FAILURE_WINDOW_MS ? prev.count : 0) + 1;
  failures.set(gameId, { count, last: now });

  const delay = RECOVER_DELAYS[count - 1];
  console.error(
    `Rotisserie engine error (game ${gameId}, attempt ${count})`,
    err instanceof Error ? err.message : err,
  );
  if (delay === undefined) return failures.delete(gameId);

  const recovery: Recovery = {
    reset,
    timeout: setTimeout(() => {
      recoveries.delete(gameId);
      void continueDraft(io, gameId, recovery.reset);
    }, delay),
  };
  recoveries.set(gameId, recovery);
}

/** After any change to the turn: let bots play, then start the next human's
 *  clock. Never throws. Runs one pass at a time per game; calls that arrive
 *  mid-pass queue exactly one more pass so no change is missed. */
export function continueDraft(
  io: GameNamespace,
  gameId: Game["id"],
  resetTimer = false,
): Promise<void> {
  const running = flights.get(gameId);
  if (running) {
    running.rerun = true;
    running.reset ||= resetTimer;
    return running.done;
  }

  const flight: Flight = {
    rerun: false,
    reset: resetTimer,
    done: Promise.resolve(),
  };
  flights.set(gameId, flight);
  flight.done = (async () => {
    try {
      do {
        const reset = flight.reset;
        flight.rerun = flight.reset = false;
        try {
          await runBots(io, gameId);
          await armTimer(io, gameId, reset);
        } catch (err) {
          recover(io, gameId, err, reset || flight.reset);
          return;
        }
      } while (flight.rerun);
    } finally {
      flights.delete(gameId);
    }
  })();
  return flight.done;
}

/** Make sure a draft that's in progress has its timer/bots running
 *  (e.g. after a server restart, when someone reconnects). Cheap no-op
 *  when nothing needs doing. */
export async function ensureRunning(io: GameNamespace, gameId: Game["id"]) {
  if (timers.has(gameId) || flights.has(gameId)) return;

  const game = await getRotoSnapshot({ id: gameId });
  if (!game?.current || game.pause != null) return;

  const botTurn = game.current.sessionId === BOT;
  const needsTimer = !botTurn && getRotoPickSeconds(game.timerBase) > 0;
  if (botTurn || needsTimer) await continueDraft(io, gameId);
}
