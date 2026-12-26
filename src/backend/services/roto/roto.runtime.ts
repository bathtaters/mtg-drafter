import type { Game, Player } from "@prisma/client";
import type { GameNamespace } from "backend/controllers/game.socket.d";
import { BOT, rotoGraceSeconds } from "assets/constants";
import prisma from "backend/libs/db";
import { metrics } from "backend/libs/metrics";
import serialized from "backend/libs/serialized";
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

declare global {
  var __rotoTimers: Map<Game["id"], NodeJS.Timeout> | undefined;
  var __rotoNamespaces: Map<Game["id"], GameNamespace> | undefined;
}
const timers = (globalThis.__rotoTimers ??= new Map());
// A game's namespace is dropped once everyone leaves and replaced when someone
// returns, so timers must emit through the newest one, not the one that armed them
const namespaces = (globalThis.__rotoNamespaces ??= new Map());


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
async function armTimer(gameId: Game["id"], reset: boolean) {
  disarmTimer(gameId);

  const game = await getRotoSnapshot({ id: gameId });
  if (!game || game.type !== "rotisserie" || !game.current) {
    // Over (or gone): nothing left to time
    namespaces.delete(gameId);
    return;
  }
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
    Math.max(deadline - Date.now(), 0) + rotoGraceSeconds * 1000,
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
    // (Queued with players' picks, see rotoPick in roto.sockets, so the checks
    // below see any pick that got in first)
    const outcome = await serialized(`pick:${gameId}`, async () => {
      // Ignore stale timers (pick was made, game paused, clock reset...)
      const game = await getRotoSnapshot({ id: gameId });
      if (!game?.current || game.current.id !== playerId || game.pause != null)
        return "stale";
      // The clock was changed after this timer was set: arm the stored one
      if (game.current.timer !== clock) return "rearm";
      // Autopick was switched off after this timer was set: their own clock runs
      if (!isAutopicking(game.current) && (clock == null || clock > Date.now()))
        return "rearm";

      // (The pick number keeps a stale timer from taking the next pick)
      const result = await autoPickFor(playerId, { n: game.picksMade + 1 });
      return { result, isBot: game.current.sessionId === BOT };
    });
    if (outcome === "stale") return;
    if (outcome === "rearm") return await continueDraft(io, gameId);

    const { result, isBot } = outcome;
    if (typeof result === "string") {
      // No pick after all: back to the rest of their own clock
      await continueDraft(io, gameId);
      if (result === "queueEmpty")
        io.emit("updateAutopick", playerId, false, "queueEmpty");
      return io.emit("updateTimer");
    }
    broadcastClaim(io, result, isBot ? "bot" : "auto");
  } catch (err) {
    console.error(`Rotisserie auto-pick failed (game ${gameId})`, err);
    // Re-arm for whoever is up now, so a rejected pick (e.g. its card was just
    // taken) or a passing database error doesn't stop the draft. (If the
    // database is down, re-arming fails too: it restarts when someone next
    // connects, see ensureRunning)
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
  // (One at a time per game: each call arms from what the last one stored)
  await serialized(`timer:${gameId}`, () => armTimer(gameId, resetTimer)).catch((err) =>
    console.error(`Rotisserie engine error (game ${gameId})`, err),
  );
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
