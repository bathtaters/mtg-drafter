import {
  isAutopicking,
  getPickNumber,
  getRotoState,
  getPicksUntil,
  resolveQueue,
  removePickedCard,
  getRotoHolding,
  claimInPool,
  claimForPlayers,
  claimForSelf,
  claimInPicks,
  toClientDeadline,
  getUpNextIdx,
  reorderPlayers,
  getRotoSeatStats,
  getSnakeOrder,
  toClockState,
} from "components/game/shared/roto.utils";
import { BOT } from "assets/constants";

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
  it("first pick belongs to seat 0", () => {
    const state = getRotoState(playersAfter(4, 0), game(1));
    expect(state).toMatchObject({
      started: true,
      round: 1,
      picksMade: 0,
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
  it("ends after the last pick", () => {
    const state = getRotoState(playersAfter(4, 12), game(1));
    expect(state).toMatchObject({ ended: true, currentIdx: -1, round: 4 });
    expect(state.picksMade).toBe(state.picksTotal);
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
    expect(resolveQueue(slots, claimed())).toEqual({ slot: 0, card: "A" });
  });
  it("falls back to backups in order", () => {
    expect(resolveQueue(slots, claimed("A"))?.card).toBe("a1");
    expect(resolveQueue(slots, claimed("A", "a1"))?.card).toBe("a2");
  });
  it("skips exhausted slots", () => {
    expect(resolveQueue(slots, claimed("A", "a1", "a2"))).toEqual({
      slot: 1,
      card: "B",
    });
  });
  it("returns null when everything is gone (or the queue is empty)", () => {
    expect(
      resolveQueue(slots, claimed("A", "a1", "a2", "B", "C", "c1")),
    ).toBeNull();
    expect(resolveQueue([], claimed())).toBeNull();
  });
});

describe("removePickedCard", () => {
  const slots = [
    { card: "A", backups: ["a1"] },
    { card: "B", backups: ["a1", "b1"] },
    { card: "C", backups: [] },
  ];
  const taken =
    (...ids: string[]) =>
    (id: string) =>
      ids.includes(id);

  it("uses up the slot whose pick it is, and only takes the card out elsewhere", () => {
    expect(removePickedCard(slots, "A", taken())).toEqual([
      { card: "B", backups: ["a1", "b1"] },
      { card: "C", backups: [] },
    ]);
  });
  it("only takes a backup out of slots it isn't standing in for", () => {
    expect(removePickedCard(slots, "a1", taken())).toEqual([
      { card: "A", backups: [] },
      { card: "B", backups: ["b1"] },
      { card: "C", backups: [] },
    ]);
  });
  it("uses up the first slot a backup stands in for (everything ahead taken)", () => {
    expect(removePickedCard(slots, "a1", taken("A", "B"))).toEqual([
      { card: "B", backups: ["b1"] },
      { card: "C", backups: [] },
    ]);
    expect(removePickedCard(slots, "b1", taken("B", "a1"))).toEqual([
      { card: "A", backups: ["a1"] },
      { card: "C", backups: [] },
    ]);
  });
  it("leaves the queue alone when the card is not in it", () => {
    expect(removePickedCard(slots, "Z", taken())).toBe(slots);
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
});

describe("getRotoSeatStats", () => {
  it("counts cards drafted and picks until each seat is up", () => {
    // 3 seats, 4 picks made: seat 2 just made the first pick of round 2
    expect(
      getRotoSeatStats(playersAfter(3, 4), { round: 2, roundCount: 3 }),
    ).toEqual([
      { drafted: 1, upIn: 1 },
      { drafted: 1, upIn: 0 },
      { drafted: 2, upIn: 4 },
    ]);
  });
});

describe("getSnakeOrder", () => {
  const order = (made: number) =>
    getSnakeOrder(
      getRotoState(playersAfter(4, made), { round: 1, roundCount: 3 }),
      4,
    );

  it("lists one full lap of the snake", () => {
    expect(order(0).seats).toEqual([0, 1, 2, 3, 3, 2, 1, 0]);
  });

  it("marks the position on the clock, by direction", () => {
    expect(order(2).activePos).toBe(2); // C after B
    expect(order(5).activePos).toBe(5); // C after D
    expect(order(9).activePos).toBe(1); // B, third round
  });

  it("marks nobody once the draft is over", () => {
    expect(order(12).activePos).toBe(-1);
  });
});

describe("isAutopicking", () => {
  it("is true for players with autopick on and for bots", () => {
    expect(isAutopicking({ autopick: true, sessionId: "someone" })).toBe(true);
    expect(isAutopicking({ autopick: false, sessionId: BOT })).toBe(true);
  });
  it("is false for ordinary players and empty seats", () => {
    expect(isAutopicking({ autopick: false, sessionId: "someone" })).toBe(false);
    expect(isAutopicking({ autopick: false, sessionId: null })).toBe(false);
  });
});

describe("toClockState", () => {
  it("converts the deadline to client time", () => {
    expect(toClockState("p1", 5_000, 1_000)).toEqual({
      playerId: "p1",
      at: expect.any(Number),
    });
  });
  it("is null when nobody is on the clock", () => {
    expect(toClockState(null, 5_000, 1_000)).toBeNull();
    expect(toClockState(undefined, undefined, undefined)).toBeNull();
  });
  it("keeps the player when the draft is untimed", () => {
    expect(toClockState("p1", null, 1_000)).toEqual({
      playerId: "p1",
      at: undefined,
    });
  });
});
