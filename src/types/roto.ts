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
  /** Picks already made in the current round (0-based position of the picker) */
  position: number;
  /** Number of picks made so far */
  picksMade: number;
  /** Total picks in the whole draft (players * roundCount) */
  picksTotal: number;
  /** True when the current round runs seat 0 -> N-1 (odd rounds) */
  ascending: boolean;
  /** Index (into the index-ordered players array) of who is on the clock, or -1 */
  currentIdx: number;
};

export type QueueResolution = {
  /** First pickable card, or null if every slot is exhausted */
  pick: { slot: number; card: GameCard["id"]; isBackup: boolean } | null;
  /** Indexes of slots whose cards have all been claimed */
  dead: number[];
};

/** Broadcast after every rotisserie pick (human, bot, timer or host). */
export type ClaimUpdate = {
  gameCardId: GameCard["id"];
  playerId: string;
  /** Picker's new pick counter */
  pick: number;
  /** Game round after this pick (roundCount + 1 once the draft is over) */
  round: number;
  /** Who is on the clock now (null once the draft is over) */
  nextPlayerId: string | null;
  /** Absolute deadline (ms, server clock) for the next picker, if timed */
  timer: number | null;
  /** Server clock when sent, so clients can convert `timer` to a countdown */
  now: number;
};
