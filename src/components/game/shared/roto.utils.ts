import type { Game, BasicPlayer, PartialGame } from "types/game";
import { BOT } from "assets/constants";
import type {
  ClaimUpdate,
  QueueSlot,
  RotoClockState,
  RotoPick,
  RotoState,
} from "types/roto";

// Pure helpers for Rotisserie (snake) drafts. Shared by backend and frontend.
// Seats are the players' array positions (players must be ordered by `index`).

export const isRoto = (
  game?: Partial<Pick<Game, "type">> | PartialGame | null,
): game is Game & { type: "rotisserie" } =>
  (game as Partial<Pick<Game, "type">> | null | undefined)?.type ===
  "rotisserie";

/** Odd rounds run seat 0 -> last, even rounds back. */
export const isAscending = (round: number) => round % 2 === 1;

/** Seats that autopick on the short clock: autopick players & bots. */
export const isAutopicking = (
  seat: Pick<BasicPlayer, "autopick" | "sessionId">,
) => seat.autopick || seat.sessionId === BOT;

/** Overall pick number (0-based) of the given seat in the given round (1-based). */
export const getPickNumber = (round: number, seat: number, seatCount: number) =>
  (round - 1) * seatCount + (isAscending(round) ? seat : seatCount - 1 - seat);

/** Seat (0-based) that makes the given overall pick (0-based). */
const getSeatAtPick = (pickIndex: number, seatCount: number) => {
  const round = Math.floor(pickIndex / seatCount) + 1;
  const position = pickIndex % seatCount;
  return isAscending(round) ? position : seatCount - 1 - position;
};

/** Seat that picks after the one on the clock, or -1 if there isn't one. */
export const getUpNextIdx = (state: RotoState, seatCount: number): number =>
  !state.started || state.ended || state.picksMade + 1 >= state.picksTotal
    ? -1
    : getSeatAtPick(state.picksMade + 1, seatCount);

/** Seats in snake order for one full lap (A B C D D C B A), and the position
 *  in that lap that's on the clock (-1 if nobody is). */
export const getSnakeOrder = (state: RotoState, seatCount: number) => ({
  seats: [...Array(seatCount * 2)].map((_, pos) =>
    getSeatAtPick(pos, seatCount),
  ),
  activePos:
    state.currentIdx < 0 ? -1 : state.picksMade % (seatCount * 2),
});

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
      picksMade: 0,
      picksTotal,
      currentIdx: -1,
    };

  // Each player's pick counter starts at 1 when the draft starts
  const picksMade = players.reduce(
    (sum, { pick }) => sum + Math.max(pick - 1, 0),
    0,
  );
  const round = Math.floor(picksMade / seats) + 1;
  const ended = round > game.roundCount;

  return {
    started,
    ended,
    round,
    picksMade,
    picksTotal,
    currentIdx: ended ? -1 : getSeatAtPick(picksMade, seats),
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

/** Per seat: cards drafted so far, and how many picks until their next turn
 *  (0 = on the clock now, -1 = no turns left). */
export const getRotoSeatStats = (
  players: Pick<BasicPlayer, "pick">[],
  game: Pick<Game, "round" | "roundCount">,
): RotoSeatStats[] => {
  const state = getRotoState(players, game);
  return players.map(({ pick }, idx) => ({
    drafted: Math.max(pick - 1, 0),
    upIn: getPicksUntil(state, idx, players.length, game.roundCount),
  }));
};
export type RotoSeatStats = { drafted: number; upIn: number };

/** Every card of a queue slot in preference order: the pick, then its backups. */
export const slotCards = ({ card, backups }: QueueSlot) => [card, ...backups];

/** Find the first available card in a queue (a slot's card, else its first
 *  available backup). */
export const resolveQueue = (
  slots: QueueSlot[],
  isClaimed: (cardId: string) => boolean,
): { slot: number; card: string } | null => {
  for (let slot = 0; slot < slots.length; slot++) {
    const card = slotCards(slots[slot]).find((id) => !isClaimed(id));
    if (card !== undefined) return { slot, card };
  }
  return null;
};

/** A pick's effect on the picker's queue (returns the same queue if it isn't in it):
 *  - a slot whose pick it is is used up (its backups aren't needed any more)
 *  - if it isn't anyone's pick, the first slot it stands in for as a backup
 *    (everything ahead of it in that slot is taken) is used up too
 *  - anywhere else only the card itself is removed */
export const removePickedCard = (
  slots: QueueSlot[],
  pickedCardId: string,
  isTaken: (cardId: string) => boolean,
): QueueSlot[] => {
  if (!slots.some((slot) => slotCards(slot).includes(pickedCardId)))
    return slots;
  let usedUp = slots.some(({ card }) => card === pickedCardId);
  return slots.flatMap((slot) => {
    if (slot.card === pickedCardId) return [];
    const idx = slot.backups.indexOf(pickedCardId);
    if (idx < 0) return [slot];
    if (!usedUp && [slot.card, ...slot.backups.slice(0, idx)].every(isTaken)) {
      usedUp = true;
      return [];
    }
    return [
      { ...slot, backups: slot.backups.filter((id) => id !== pickedCardId) },
    ];
  });
};

/** One entry per seat: 1 for the player on the clock, else 0
 *  (what the sidebar/header show as "packs held" in booster drafts). */
export const getRotoHolding = (
  players: Pick<BasicPlayer, "pick">[],
  game: Pick<Game, "round" | "roundCount">,
) => {
  const { currentIdx } = getRotoState(players, game);
  return players.map((_, idx) => (idx === currentIdx ? 1 : 0));
};

// Client state updates for a live claim (pure, so they're easy to test)

type PoolCard = { id: string; playerId: string | null; board: string };

/** Mark the claimed card as taken. */
export const claimInPool = <Pack extends { cards: PoolCard[] }>(
  packs: Pack[],
  { gameCardId, playerId }: Pick<ClaimUpdate, "gameCardId" | "playerId">,
): Pack[] =>
  packs.map((pack) =>
    !pack.cards.some(({ id }) => id === gameCardId)
      ? pack
      : {
          ...pack,
          cards: pack.cards.map((card) =>
            card.id === gameCardId
              ? { ...card, playerId, board: "main" }
              : card,
          ),
        },
  );

/** Update the claimant's pick counter. */
export const claimForPlayers = <P extends Pick<BasicPlayer, "id" | "pick">>(
  players: P[],
  { playerId, pick }: Pick<ClaimUpdate, "playerId" | "pick">,
): P[] => players.map((p) => (p.id === playerId ? { ...p, pick } : p));

/** Add the card to the signed-in player's deck when it's their claim.
 *  `pool` must be the pool *before* the claim is applied. */
export function claimForSelf<
  C extends PoolCard,
  Self extends { id: string; pick: number; cards: C[] },
>(
  self: Self | undefined,
  pool: C[],
  {
    gameCardId,
    playerId,
    pick,
  }: Pick<ClaimUpdate, "gameCardId" | "playerId" | "pick">,
): Self | undefined {
  if (!self || self.id !== playerId) return self;
  const card = pool.find(({ id }) => id === gameCardId);
  const owned = self.cards.some(({ id }) => id === gameCardId);
  return {
    ...self,
    pick,
    cards:
      !card || owned
        ? self.cards
        : [...self.cards, { ...card, playerId, board: "main" } as C],
  };
}

/** Append to the ordered pick list (ignoring replays). */
export const claimInPicks = (
  picks: RotoPick[],
  {
    gameCardId,
    playerId,
    n,
  }: Pick<ClaimUpdate, "gameCardId" | "playerId" | "n">,
): RotoPick[] =>
  picks.some(({ cardId }) => cardId === gameCardId)
    ? picks
    : [...picks, { cardId: gameCardId, playerId, n }];

/** Claims newer than a snapshot of the draft (a reload can overwrite a claim
 *  that arrived while it was still in flight, so those get re-applied). */
export const selectNewerClaims = (
  claims: ClaimUpdate[],
  picks: Pick<RotoPick, "n">[],
) => {
  const latest = picks.reduce((max, { n }) => Math.max(max, n), 0);
  return claims.filter(({ n }) => n > latest);
};

/** Put players in the given seat order (and keep their `index` in step). */
export const reorderPlayers = <P extends Pick<BasicPlayer, "id" | "index">>(
  players: P[],
  playerIds: string[],
): P[] => {
  const byId = new Map(players.map((p) => [p.id, p]));
  const ordered = playerIds.flatMap((id) => byId.get(id) ?? []);
  // Ignore an order that doesn't list exactly the players we have
  return ordered.length !== players.length ||
    new Set(playerIds).size !== players.length
    ? players
    : ordered.map((p, index) => ({ ...p, index }));
};

/** Absolute client-clock deadline for a server deadline (server/client clocks differ). */
export const toClientDeadline = (
  serverDeadline: number | null | undefined,
  serverNow: number | null | undefined,
  clientNow = Date.now(),
) =>
  serverDeadline == null || serverNow == null
    ? undefined
    : serverDeadline - serverNow + clientNow;

/** Who's on the clock and their client-clock deadline (null when nobody is). */
export const toClockState = (
  playerId: string | null | undefined,
  serverDeadline: number | null | undefined,
  serverNow: number | null | undefined,
): RotoClockState | null =>
  playerId
    ? { playerId, at: toClientDeadline(serverDeadline, serverNow) }
    : null;

/** A seat's player name (or its position, while it has none) */
export const seatName = (name: string | null | undefined, idx: number) =>
  name || `Seat ${idx + 1}`;
