import type { GameCard } from "@prisma-gen/browser";

/** One queued pick: the preferred card plus ordered backups (same slot).
 *  A slot is satisfied by *any one* of its cards, then disappears. */
export type QueueSlot = {
  card: GameCard["id"];
  backups: GameCard["id"][];
};

export type RotoState = {
  /** Draft has begun (round >= 1) */
  started: boolean;
  /** All rounds completed */
  ended: boolean;
  /** Current snake round (1-based). After the end, roundCount + 1 */
  round: number;
  /** Number of picks made so far */
  picksMade: number;
  /** Total picks in the whole draft (players * roundCount) */
  picksTotal: number;
  /** Index (into the index-ordered players array) of who is on the clock, or -1 */
  currentIdx: number;
};

/** Broadcast after every rotisserie pick (human, bot, timer or host). */
export type ClaimUpdate = {
  gameCardId: GameCard["id"];
  playerId: string;
  /** Picker's new pick counter */
  pick: number;
  /** Overall pick number of this pick (1-based) */
  n: number;
  /** Game round after this pick (roundCount + 1 once the draft is over) */
  round: number;
  /** Who is on the clock now (null once the draft is over) */
  nextPlayerId: string | null;
  /** Time left (ms) on the next picker's clock when sent, if timed */
  remaining: number | null;
  /** The clock is stopped (the game is paused) */
  paused: boolean;
};

/** One completed pick, in draft order. */
export type RotoPick = {
  cardId: GameCard["id"];
  playerId: string;
  /** Overall pick number (1-based) */
  n: number;
};

/** The running pick clock as the client keeps it, on the client's clock (ms):
 *  `at` = deadline, `pausedAt` = when it stopped (while paused). */
export type RotoClockState = {
  playerId: string | null;
  at?: number;
  pausedAt?: number;
};

/** Whose pick clock is running and the time left on it (ms). Sent as time
 *  left, so the server's and browser's clocks needn't agree. */
export type RotoClock = { playerId: string; remaining: number; paused: boolean };

/** What to pick for overall pick #n now that the clock ran out (nothing leaves
 *  it to the server: their queue, else autopick). */
export type PickAnswer = (n: number) => GameCard["id"] | undefined;

/** Why the server turned a player's autopick off. */
export type AutopickOffReason = "queueEmpty";

export enum RotoTabs {
  pool = "pool",
  picks = "picks",
  main = "main",
  side = "side",
}
