import type { Game, BasicPlayer } from "types/game";
import type { QueueResolution, QueueSlot, RotoState } from "types/roto";

// Pure helpers for Rotisserie (snake) drafts. Shared by backend and frontend.
// Seats are the players' array positions (players must be ordered by `index`).

export const isRoto = (game?: Partial<Pick<Game, "type">> | null): boolean =>
  game?.type === "rotisserie";

const isAscending = (round: number) => round % 2 === 1;

/** Overall pick number (0-based) of the given seat in the given round (1-based). */
export const getPickNumber = (round: number, seat: number, seatCount: number) =>
  (round - 1) * seatCount + (isAscending(round) ? seat : seatCount - 1 - seat);

/** Derive whose turn it is from each player's pick counter. */
export function getRotoState(
  players: Pick<BasicPlayer, "pick">[],
  game: Pick<Game, "round" | "roundCount">,
): RotoState {
  const seats = players.length;
  const picksTotal = seats * game.roundCount;
  const started = seats > 0 && game.round >= 1;

  if (!started)
    return {
      started: false,
      ended: false,
      round: Math.max(game.round, 0),
      position: 0,
      picksMade: 0,
      picksTotal,
      ascending: true,
      currentIdx: -1,
    };

  // Each player's pick counter starts at 1 when the draft starts
  const picksMade = players.reduce(
    (sum, { pick }) => sum + Math.max(pick - 1, 0),
    0,
  );
  const round = Math.floor(picksMade / seats) + 1;
  const position = picksMade % seats;
  const ascending = isAscending(round);
  const ended = round > game.roundCount;

  return {
    started,
    ended,
    round,
    position,
    picksMade,
    picksTotal,
    ascending,
    currentIdx: ended ? -1 : ascending ? position : seats - 1 - position,
  };
}

/** Picks that will happen before the seat is next on the clock
 *  (0 = on the clock now, -1 = no turns left). */
export function getPicksUntil(
  state: RotoState,
  seat: number,
  seatCount: number,
  roundCount: number,
) {
  if (!state.started || state.ended) return -1;
  if (seat < 0 || seat >= seatCount) return -1;
  for (let round = state.round; round <= roundCount; round++) {
    const pickNumber = getPickNumber(round, seat, seatCount);
    if (pickNumber >= state.picksMade) return pickNumber - state.picksMade;
  }
  return -1;
}

/** Find the first available card in a queue (a slot's card, else its first
 *  available backup) and report slots that can no longer be satisfied. */
export function resolveQueue(
  slots: QueueSlot[],
  isClaimed: (cardId: string) => boolean,
): QueueResolution {
  const dead: number[] = [];
  let pick: QueueResolution["pick"] = null;

  slots.forEach((slot, idx) => {
    const card = [slot.card, ...slot.backups].find((id) => !isClaimed(id));
    if (card === undefined) dead.push(idx);
    else if (!pick) pick = { slot: idx, card, isBackup: card !== slot.card };
  });

  return { pick, dead };
}

/** Remove every slot that contains the card (as its pick or a backup),
 *  and drop claimed backups from the slots that remain. */
export const removeSatisfiedSlots = (
  slots: QueueSlot[],
  pickedCardId: string,
  isClaimed: (cardId: string) => boolean = () => false,
): QueueSlot[] =>
  slots
    .filter(
      ({ card, backups }) =>
        card !== pickedCardId && !backups.includes(pickedCardId),
    )
    .map(({ card, backups }) => ({
      card,
      backups: backups.filter((id) => !isClaimed(id)),
    }));

// Pool helpers

export const getUnclaimed = <C extends { playerId: string | null }>(
  cards: C[],
) => cards.filter(({ playerId }) => !playerId);

export const getPlayerPicks = <
  C extends { playerId: string | null; board?: string },
>(
  cards: C[],
  playerId: string,
  board?: C["board"],
) =>
  cards.filter(
    (card) => card.playerId === playerId && (!board || card.board === board),
  );
