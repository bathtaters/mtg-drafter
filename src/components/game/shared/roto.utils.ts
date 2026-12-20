import type { Game, BasicPlayer, PartialGame } from "types/game";
import type {
  ClaimUpdate,
  QueueResolution,
  QueueSlot,
  RotoPick,
  RotoState,
} from "types/roto";

// Pure helpers for Rotisserie (snake) drafts. Shared by backend and frontend.
// Seats are the players' array positions (players must be ordered by `index`).

export const isRoto = (
  game?: Partial<Pick<Game, "type">> | PartialGame | null,
): boolean =>
  (game as Partial<Pick<Game, "type">> | null | undefined)?.type ===
  "rotisserie";

const isAscending = (round: number) => round % 2 === 1;

/** Overall pick number (0-based) of the given seat in the given round (1-based). */
export const getPickNumber = (round: number, seat: number, seatCount: number) =>
  (round - 1) * seatCount + (isAscending(round) ? seat : seatCount - 1 - seat);

/** Seat (0-based) that makes the given overall pick (0-based). */
export const getSeatAtPick = (pickIndex: number, seatCount: number) => {
  const round = Math.floor(pickIndex / seatCount) + 1;
  const position = pickIndex % seatCount;
  return isAscending(round) ? position : seatCount - 1 - position;
};

/** Seat that picks after the one on the clock, or -1 if there isn't one. */
export const getUpNextIdx = (state: RotoState, seatCount: number): number =>
  !state.started || state.ended || state.picksMade + 1 >= state.picksTotal
    ? -1
    : getSeatAtPick(state.picksMade + 1, seatCount);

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

/** Every card of a queue slot in preference order: the pick, then its backups. */
export const slotCards = ({ card, backups }: QueueSlot) => [card, ...backups];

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

// Client state updates for a live claim (pure, so they're easy to test)

/** One entry per seat: 1 for the player on the clock, else 0
 *  (what the sidebar/header show as "packs held" in booster drafts). */
export const getRotoHolding = (
  players: Pick<BasicPlayer, "pick">[],
  game: Pick<Game, "round" | "roundCount">,
) => {
  const { currentIdx } = getRotoState(players, game);
  return players.map((_, idx) => (idx === currentIdx ? 1 : 0));
};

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
