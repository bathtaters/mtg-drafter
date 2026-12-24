import type { Game, Player } from "@prisma/client";
import type { GameNamespace } from "backend/controllers/game.socket.d";
import { BOT } from "assets/constants";
import prisma from "backend/libs/db";
import { metrics } from "backend/libs/metrics";
import {
  getPickDeadline,
  getRotoPickSeconds,
} from "backend/utils/roto/roto.utils";
import { isAutopicking } from "components/game/shared/roto.utils";
import {
  autoPickFor,
  getRotoSnapshot,
  type RotoPickResult,
} from "./roto.services";

// Live (in-memory) side of a rotisserie draft: pick timers.
// Stored on globalThis so dev hot-reloads don't orphan running timers.

/** Bookkeeping for overlapping `continueDraft` calls on one game: only the
 *  newest call goes on to arm the timer, and it inherits any pending reset. */
type Run = { gen: number; reset: boolean; latest: Promise<void> };

declare global {
  var __rotoTimers: Map<Game["id"], NodeJS.Timeout> | undefined;
  var __rotoRuns: Map<Game["id"], Run> | undefined;
  var __rotoNamespaces: Map<Game["id"], GameNamespace> | undefined;
}
const timers = (globalThis.__rotoTimers ??= new Map());
const runs = (globalThis.__rotoRuns ??= new Map());
// A game's namespace is dropped once everyone leaves and replaced when someone
// returns, so timers must emit through the newest one, not the one that armed them
const namespaces = (globalThis.__rotoNamespaces ??= new Map());

/** Wait this long past a deadline so a pick sent right at 0:00 still counts. */
const GRACE_MS = 1000;

// -- BROADCAST -- \\

export function broadcastClaim(
  io: GameNamespace,
  { gameId, autopickOff, ...claim }: RotoPickResult,
  actor: "human" | "bot" | "auto",
) {
  metrics.picksMade.inc({ actor });
  io.emit("updateClaim", { ...claim, now: Date.now() });
  if (autopickOff) io.emit("updateAutopick", claim.playerId, false, "queueEmpty");
}

// -- TIMER -- \\

function disarmTimer(gameId: Game["id"]) {
  const timer = timers.get(gameId);
  if (timer) clearTimeout(timer);
  timers.delete(gameId);
}

/** (Re)schedule the auto-pick for whoever is on the clock. */
async function armTimer(gameId: Game["id"], run: Run, gen: number) {
  disarmTimer(gameId);

  const game = await getRotoSnapshot({ id: gameId });
  if (run.gen !== gen) return; // A newer call took over
  if (!game || game.type !== "rotisserie" || !game.current) {
    // Over (or gone): nothing left to time
    runs.delete(gameId);
    namespaces.delete(gameId);
    return;
  }
  const { current } = game;

  // The stored deadline is the player's own clock (discarded when asked to)
  const reset = run.reset;
  run.reset = false;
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
  if (run.gen !== gen || deadline == null || game.pause != null) return;

  disarmTimer(gameId);
  const clock = stored;
  const handle: NodeJS.Timeout = setTimeout(
    () => void onExpire(gameId, current.id, clock, handle),
    Math.max(deadline - Date.now(), 0) + GRACE_MS,
  );
  timers.set(gameId, handle);
}

async function onExpire(
  gameId: Game["id"],
  playerId: Player["id"],
  /** The stored deadline when the timer was set */
  clock: number | null,
  handle: NodeJS.Timeout,
) {
  if (timers.get(gameId) === handle) timers.delete(gameId);
  const io = namespaces.get(gameId);
  if (!io) return;
  try {
    // Ignore stale timers (pick was made, game paused, clock reset...)
    const game = await getRotoSnapshot({ id: gameId });
    if (!game?.current || game.current.id !== playerId || game.pause != null)
      return;
    // The clock was changed after this timer was set: arm the stored one
    if (game.current.timer !== clock) return await continueDraft(io, gameId);
    // Autopick was switched off after this timer was set: their own clock runs
    if (!isAutopicking(game.current) && (clock == null || clock > Date.now()))
      return await continueDraft(io, gameId);

    const result = await autoPickFor(playerId);
    if (typeof result === "string") {
      // No pick after all: back to the rest of their own clock
      await continueDraft(io, gameId);
      if (result === "queueEmpty")
        io.emit("updateAutopick", playerId, false, "queueEmpty");
      return io.emit("updateTimer");
    }
    broadcastClaim(io, result, game.current.sessionId === BOT ? "bot" : "auto");
  } catch (err) {
    // The draft restarts the next time someone connects (see ensureRunning)
    return console.error(`Rotisserie auto-pick failed (game ${gameId})`, err);
  }
  await continueDraft(io, gameId);
}

/** After any change to the turn (or its clock): arm the timer for whoever is
 *  on the clock. Never throws.
 *  @param resetTimer Discard the stored deadline and start the pick clock over. */
export async function continueDraft(
  io: GameNamespace,
  gameId: Game["id"],
  resetTimer = false,
): Promise<void> {
  namespaces.set(gameId, io);
  const run = runs.get(gameId) ?? { gen: 0, reset: false, latest: Promise.resolve() };
  runs.set(gameId, run);
  const gen = ++run.gen;
  run.reset ||= resetTimer;

  run.latest = armTimer(gameId, run, gen).catch((err) =>
    console.error(`Rotisserie engine error (game ${gameId})`, err),
  );
  await run.latest;
  if (run.gen !== gen) await run.latest; // Superseded: finish with the newest call
}

/** Make sure a draft that's in progress has its timer running (e.g. after a
 *  server restart, when someone reconnects). */
export async function ensureRunning(
  io: GameNamespace,
  where: Parameters<typeof getRotoSnapshot>[0],
) {
  const game = await getRotoSnapshot(where);
  if (!game?.current) return;
  namespaces.set(game.id, io);
  if (game.pause != null || timers.has(game.id)) return;
  if (getRotoPickSeconds(game.timerBase, isAutopicking(game.current)) > 0)
    await continueDraft(io, game.id);
}
