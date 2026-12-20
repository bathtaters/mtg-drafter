import {
  isRoto,
  getPickNumber,
  getRotoState,
  getPicksUntil,
  resolveQueue,
  removeSatisfiedSlots,
  getUnclaimed,
  getPlayerPicks,
  getRotoHolding,
  claimInPool,
  claimForPlayers,
  claimForSelf,
  claimInPicks,
  toClientDeadline,
  getSeatAtPick,
  getUpNextIdx,
  reorderPlayers,
} from "components/game/shared/roto.utils";

// Build players whose pick counters correspond to `made` picks having happened
// in a draft that started with every counter at 1.
const playersAfter = (seats: number, made: number) =>
  [...Array(seats)].map((_, seat) => {
    let count = 0;
    for (let n = 0; n < made; n++) {
      const round = Math.floor(n / seats) + 1;
      const pos = n % seats;
      const picker = round % 2 === 1 ? pos : seats - 1 - pos;
      if (picker === seat) count++;
    }
    return { pick: 1 + count };
  });

const game = (round: number, roundCount = 3) => ({ round, roundCount });

describe("isRoto", () => {
  it("detects rotisserie games only", () => {
    expect(isRoto({ type: "rotisserie" })).toBe(true);
    expect(isRoto({ type: "cube" })).toBe(false);
    expect(isRoto({ type: "booster" })).toBe(false);
    expect(isRoto({ type: null })).toBe(false);
    expect(isRoto({})).toBe(false);
    expect(isRoto(undefined)).toBe(false);
    expect(isRoto(null)).toBe(false);
  });
});

describe("getPickNumber", () => {
  it("odd rounds ascend, even rounds descend", () => {
    expect([0, 1, 2, 3].map((s) => getPickNumber(1, s, 4))).toEqual([
      0, 1, 2, 3,
    ]);
    expect([0, 1, 2, 3].map((s) => getPickNumber(2, s, 4))).toEqual([
      7, 6, 5, 4,
    ]);
    expect([0, 1, 2, 3].map((s) => getPickNumber(3, s, 4))).toEqual([
      8, 9, 10, 11,
    ]);
  });
  it("last seat gets back-to-back picks at the turn", () => {
    expect(getPickNumber(1, 3, 4)).toBe(3);
    expect(getPickNumber(2, 3, 4)).toBe(4);
  });
  it("works with an odd seat count", () => {
    expect([0, 1, 2].map((s) => getPickNumber(2, s, 3))).toEqual([5, 4, 3]);
  });
});

describe("getRotoState", () => {
  it("is not started before round 1", () => {
    const state = getRotoState([{ pick: 0 }, { pick: 0 }], game(0));
    expect(state).toMatchObject({
      started: false,
      ended: false,
      currentIdx: -1,
    });
    expect(state.picksTotal).toBe(6);
  });
  it("handles no players", () => {
    expect(getRotoState([], game(1)).started).toBe(false);
  });
  it("first pick belongs to seat 0", () => {
    const state = getRotoState(playersAfter(4, 0), game(1));
    expect(state).toMatchObject({
      started: true,
      round: 1,
      position: 0,
      picksMade: 0,
      ascending: true,
      currentIdx: 0,
    });
  });
  it("follows the snake across rounds (4 seats)", () => {
    const expected = [0, 1, 2, 3, 3, 2, 1, 0, 0, 1, 2, 3];
    expected.forEach((seat, made) => {
      const state = getRotoState(playersAfter(4, made), game(1));
      expect(state.currentIdx).toBe(seat);
      expect(state.picksMade).toBe(made);
      expect(state.round).toBe(Math.floor(made / 4) + 1);
    });
  });
  it("follows the snake with an odd seat count (3 seats)", () => {
    const expected = [0, 1, 2, 2, 1, 0, 0, 1, 2];
    expected.forEach((seat, made) => {
      expect(getRotoState(playersAfter(3, made), game(1)).currentIdx).toBe(
        seat,
      );
    });
  });
  it("single player picks every turn", () => {
    for (let made = 0; made < 3; made++)
      expect(getRotoState(playersAfter(1, made), game(1)).currentIdx).toBe(0);
  });
  it("reports direction per round", () => {
    expect(getRotoState(playersAfter(4, 3), game(1)).ascending).toBe(true);
    expect(getRotoState(playersAfter(4, 4), game(1)).ascending).toBe(false);
  });
  it("ends after the last pick", () => {
    const state = getRotoState(playersAfter(4, 12), game(1));
    expect(state).toMatchObject({ ended: true, currentIdx: -1, round: 4 });
    expect(state.picksMade).toBe(state.picksTotal);
  });
  it("is not ended one pick early", () => {
    expect(getRotoState(playersAfter(4, 11), game(1)).ended).toBe(false);
  });
});

describe("getPicksUntil", () => {
  const seats = 4;
  const until = (made: number, seat: number) =>
    getPicksUntil(
      getRotoState(playersAfter(seats, made), game(1)),
      seat,
      seats,
      3,
    );

  it("is 0 for the player on the clock", () => {
    expect(until(0, 0)).toBe(0);
    expect(until(5, 2)).toBe(0);
  });
  it("counts picks before the seat's next turn", () => {
    expect(until(0, 3)).toBe(3);
    expect(until(1, 0)).toBe(6); // seat 0 next picks at overall index 7
  });
  it("sees the double pick at a snake turn", () => {
    expect(until(3, 3)).toBe(0);
    expect(until(4, 3)).toBe(0);
  });
  it("is -1 when the seat has no turns left", () => {
    expect(until(8, 3)).toBe(3); // round 3 just starting
    expect(until(9, 0)).toBe(-1); // seat 0 already took its last pick
    expect(until(11, 3)).toBe(0);
    expect(until(12, 0)).toBe(-1); // draft over
    expect(getPicksUntil(getRotoState([], game(0)), 0, 0, 3)).toBe(-1);
  });
  it("is -1 for a seat that does not exist (e.g. a spectator)", () => {
    const state = getRotoState(playersAfter(seats, 2), game(1));
    expect(getPicksUntil(state, -1, seats, 3)).toBe(-1);
    expect(getPicksUntil(state, seats, seats, 3)).toBe(-1);
  });
});

describe("resolveQueue", () => {
  const slots = [
    { card: "A", backups: ["a1", "a2"] },
    { card: "B", backups: [] },
    { card: "C", backups: ["c1"] },
  ];
  const claimed =
    (...ids: string[]) =>
    (id: string) =>
      ids.includes(id);

  it("picks the first slot's card when available", () => {
    expect(resolveQueue(slots, claimed())).toEqual({
      pick: { slot: 0, card: "A", isBackup: false },
      dead: [],
    });
  });
  it("falls back to backups in order", () => {
    expect(resolveQueue(slots, claimed("A")).pick).toEqual({
      slot: 0,
      card: "a1",
      isBackup: true,
    });
    expect(resolveQueue(slots, claimed("A", "a1")).pick).toEqual({
      slot: 0,
      card: "a2",
      isBackup: true,
    });
  });
  it("skips exhausted slots and reports them", () => {
    expect(resolveQueue(slots, claimed("A", "a1", "a2"))).toEqual({
      pick: { slot: 1, card: "B", isBackup: false },
      dead: [0],
    });
  });
  it("reports dead slots after the pick too", () => {
    expect(resolveQueue(slots, claimed("B")).dead).toEqual([1]);
  });
  it("returns no pick when everything is gone", () => {
    expect(
      resolveQueue(slots, claimed("A", "a1", "a2", "B", "C", "c1")),
    ).toEqual({
      pick: null,
      dead: [0, 1, 2],
    });
  });
  it("handles an empty queue", () => {
    expect(resolveQueue([], claimed())).toEqual({ pick: null, dead: [] });
  });
  it("allows a card to be a backup in several slots and a primary", () => {
    const shared = [
      { card: "X", backups: ["S"] },
      { card: "Y", backups: ["S"] },
      { card: "S", backups: [] },
    ];
    expect(resolveQueue(shared, claimed("X", "Y")).pick).toEqual({
      slot: 0,
      card: "S",
      isBackup: true,
    });
  });
});

describe("removeSatisfiedSlots", () => {
  const slots = [
    { card: "A", backups: ["a1"] },
    { card: "B", backups: ["a1", "b1"] },
    { card: "C", backups: [] },
  ];

  it("removes the slot whose primary was picked", () => {
    expect(removeSatisfiedSlots(slots, "A")).toEqual([
      { card: "B", backups: ["a1", "b1"] },
      { card: "C", backups: [] },
    ]);
  });
  it("removes every slot where the card is a backup", () => {
    expect(removeSatisfiedSlots(slots, "a1")).toEqual([
      { card: "C", backups: [] },
    ]);
  });
  it("drops claimed backups from remaining slots", () => {
    const result = removeSatisfiedSlots(slots, "C", (id) => id === "b1");
    expect(result[1]).toEqual({ card: "B", backups: ["a1"] });
  });
  it("leaves the queue alone when the card is not in it", () => {
    expect(removeSatisfiedSlots(slots, "Z")).toEqual(slots);
  });
});

describe("pool helpers", () => {
  const cards = [
    { id: 1, playerId: null, board: "main" },
    { id: 2, playerId: "p1", board: "main" },
    { id: 3, playerId: "p1", board: "side" },
    { id: 4, playerId: "p2", board: "main" },
  ];
  it("getUnclaimed", () => {
    expect(getUnclaimed(cards).map(({ id }) => id)).toEqual([1]);
  });
  it("getPlayerPicks", () => {
    expect(getPlayerPicks(cards, "p1").map(({ id }) => id)).toEqual([2, 3]);
    expect(getPlayerPicks(cards, "p1", "side").map(({ id }) => id)).toEqual([
      3,
    ]);
    expect(getPlayerPicks(cards, "nobody")).toEqual([]);
  });
});

describe("getRotoHolding", () => {
  it("is 1 for the picker on the clock only", () => {
    expect(getRotoHolding(playersAfter(4, 0), game(1))).toEqual([1, 0, 0, 0]);
    expect(getRotoHolding(playersAfter(4, 4), game(1))).toEqual([0, 0, 0, 1]);
    expect(getRotoHolding(playersAfter(4, 5), game(1))).toEqual([0, 0, 1, 0]);
  });
  it("is all zeros before the start and after the end", () => {
    expect(getRotoHolding([{ pick: 0 }, { pick: 0 }], game(0))).toEqual([0, 0]);
    expect(getRotoHolding(playersAfter(4, 12), game(1))).toEqual([0, 0, 0, 0]);
    expect(getRotoHolding([], game(1))).toEqual([]);
  });
});

describe("claim helpers", () => {
  type TestCard = {
    id: string;
    playerId: string | null;
    board: string;
    name: string;
  };
  const pool: TestCard[] = [
    { id: "a", playerId: null, board: "main", name: "A" },
    { id: "b", playerId: null, board: "main", name: "B" },
  ];
  const claim = { gameCardId: "a", playerId: "me", pick: 2, n: 1 };

  it("claimInPool marks only the claimed card", () => {
    const packs = [{ index: 0, cards: pool }];
    const next = claimInPool(packs, claim);
    expect(next[0].cards.map((c) => c.playerId)).toEqual(["me", null]);
    expect(packs[0].cards[0].playerId).toBeNull(); // not mutated
  });
  it("claimInPool tolerates an unknown card or empty pool", () => {
    expect(claimInPool([], claim)).toEqual([]);
    const packs = [{ index: 0, cards: pool }];
    expect(claimInPool(packs, { ...claim, gameCardId: "zzz" })).toEqual(packs);
  });
  it("claimForPlayers updates only the claimant's counter", () => {
    const players = [
      { id: "me", pick: 1 },
      { id: "you", pick: 1 },
    ];
    expect(claimForPlayers(players, claim)).toEqual([
      { id: "me", pick: 2 },
      { id: "you", pick: 1 },
    ]);
  });
  it("claimForSelf adds the card to my deck when it is my claim", () => {
    const self = { id: "me", pick: 1, cards: [] as TestCard[] };
    const next = claimForSelf(self, pool, claim)!;
    expect(next.pick).toBe(2);
    expect(next.cards).toEqual([{ ...pool[0], playerId: "me", board: "main" }]);
  });
  it("claimForSelf ignores other players' claims and replays", () => {
    const self = { id: "me", pick: 1, cards: [] as TestCard[] };
    expect(claimForSelf(self, pool, { ...claim, playerId: "you" })).toBe(self);
    expect(claimForSelf(undefined, pool, claim)).toBeUndefined();
    const owned = {
      id: "me",
      pick: 2,
      cards: [{ ...pool[0], playerId: "me" }],
    };
    expect(claimForSelf(owned, pool, claim)!.cards).toHaveLength(1);
  });
  it("claimForSelf still advances the counter if the pool isn't loaded yet", () => {
    const self = { id: "me", pick: 1, cards: [] as TestCard[] };
    expect(claimForSelf(self, [] as TestCard[], claim)).toMatchObject({
      pick: 2,
      cards: [],
    });
  });
  it("claimInPicks appends in order and ignores replays", () => {
    const first = claimInPicks([], claim);
    expect(first).toEqual([{ cardId: "a", playerId: "me", n: 1 }]);
    expect(claimInPicks(first, claim)).toBe(first);
    expect(
      claimInPicks(first, { gameCardId: "b", playerId: "you", n: 2 }).map(
        (p) => p.n,
      ),
    ).toEqual([1, 2]);
  });
  it("toClientDeadline converts between server and client clocks", () => {
    expect(toClientDeadline(10_000, 4_000, 100)).toBe(6_100);
    expect(toClientDeadline(null, 4_000, 100)).toBeUndefined();
    expect(toClientDeadline(10_000, undefined, 100)).toBeUndefined();
  });
});

describe("getSeatAtPick", () => {
  it("walks the snake", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((n) => getSeatAtPick(n, 4))).toEqual([
      0, 1, 2, 3, 3, 2, 1, 0,
    ]);
    expect([0, 1, 2, 3, 4, 5].map((n) => getSeatAtPick(n, 3))).toEqual([
      0, 1, 2, 2, 1, 0,
    ]);
  });
  it("is the inverse of getPickNumber", () => {
    for (const seats of [1, 2, 3, 5]) {
      for (let round = 1; round <= 4; round++) {
        for (let seat = 0; seat < seats; seat++) {
          expect(getSeatAtPick(getPickNumber(round, seat, seats), seats)).toBe(
            seat,
          );
        }
      }
    }
  });
});

describe("getUpNextIdx", () => {
  const next = (made: number, seats = 4, rounds = 3) =>
    getUpNextIdx(
      getRotoState(playersAfter(seats, made), game(1, rounds)),
      seats,
    );

  it("is the seat after the one on the clock", () => {
    expect(next(0)).toBe(1);
    expect(next(2)).toBe(3);
  });
  it("sees the repeat pick at a snake turn", () => {
    expect(next(3)).toBe(3); // seat 3 picks twice in a row
    expect(next(4)).toBe(2);
  });
  it("is -1 on the final pick, before the start and after the end", () => {
    expect(next(11)).toBe(-1);
    expect(next(12)).toBe(-1);
    expect(getUpNextIdx(getRotoState([{ pick: 0 }], game(0)), 1)).toBe(-1);
  });
});

describe("reorderPlayers", () => {
  const list = [
    { id: "a", index: 0 },
    { id: "b", index: 1 },
    { id: "c", index: 2 },
  ];
  it("reorders and renumbers", () => {
    expect(reorderPlayers(list, ["c", "a", "b"])).toEqual([
      { id: "c", index: 0 },
      { id: "a", index: 1 },
      { id: "b", index: 2 },
    ]);
  });
  it("keeps extra player data", () => {
    const withName = [
      { id: "a", index: 0, name: "Ann" },
      { id: "b", index: 1, name: "Bob" },
    ];
    expect(reorderPlayers(withName, ["b", "a"])[0]).toEqual({
      id: "b",
      index: 0,
      name: "Bob",
    });
  });
  it("ignores an order that doesn't match the players", () => {
    expect(reorderPlayers(list, ["a", "b"])).toBe(list);
    expect(reorderPlayers(list, ["a", "b", "z"])).toBe(list);
    expect(reorderPlayers(list, ["a", "a", "b"])).toBe(list);
    expect(reorderPlayers(list, [])).toBe(list);
  });
});
