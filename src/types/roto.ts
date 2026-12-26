import type { GameCard } from "@prisma/client";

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
  /** Absolute deadline (ms, server clock) for the next picker, if timed */
  timer: number | null;
  /** Server clock when sent, so clients can convert `timer` to a countdown */
  now: number;
};

/** One completed pick, in draft order. */
export type RotoPick = {
  cardId: GameCard["id"];
  playerId: string;
  /** Overall pick number (1-based) */
  n: number;
};

/** The running pick clock as the client keeps it (`at` = deadline on the client's clock). */
export type RotoClockState = { playerId: string | null; at?: number };

/** Whose pick clock is running and when it ends (server clock, ms). */
export type RotoClock = { playerId: string; timer: number };

/** Why the server turned a player's autopick off. */
export type AutopickOffReason = "queueEmpty";

export enum RotoTabs {
  pool = "pool",
  queue = "queue",
  picks = "picks",
  main = "main",
  side = "side",
}
