import { renderHook, act } from "@testing-library/react";
import useLocalController from "components/game/index/services/local.controller";
import type { ServerSuccess } from "types/game";
import type { ClaimUpdate } from "types/roto";

jest.mock("next/router", () => ({
  useRouter: () => ({ asPath: "/game/abc" }),
}));
jest.mock("components/game/index/basic.controller", () => ({
  reloadData: jest.fn(),
}));

const lands = { w: 0, u: 0, b: 0, r: 0, g: 0 };
const card = (id: string, playerId: string | null = null) => ({
  id,
  foil: false,
  board: "main",
  playerId,
  gameId: "g1",
  packIdx: 0,
  cardId: `c-${id}`,
  card: { uuid: `c-${id}`, name: `Card ${id}`, otherFaces: [] },
});
const seats = (picks: number[] = [1, 1, 1]) =>
  picks.map((pick, index) => ({
    id: `p${index}`,
    name: `Player ${index}`,
    sessionId: `s${index}`,
    pick,
    index,
  }));

function props(over: Partial<Record<string, any>> = {}) {
  return {
    options: {
      id: "g1",
      name: "Roto",
      url: "abc",
      type: "rotisserie",
      round: 1,
      roundCount: 3,
      pause: null,
      hostId: "s0",
      watchers: [],
      banned: [],
    },
    players: seats(),
    packs: [{ index: 0, cards: [card("a"), card("b"), card("c")] }],
    packSize: 0,
    player: {
      id: "p0",
      name: "Player 0",
      sessionId: "s0",
      pick: 1,
      cards: [],
      basics: { main: lands, side: lands },
      timer: null,
    },
    picks: [],
    clock: null,
    sessionId: "s0",
    now: 1_000,
    ...over,
  } as unknown as ServerSuccess;
}

const claim = (over: Partial<ClaimUpdate> = {}): ClaimUpdate => ({
  gameCardId: "a",
  playerId: "p0",
  pick: 2,
  n: 1,
  round: 1,
  nextPlayerId: "p1",
  timer: null,
  now: 1_000,
  ...over,
});

const setup = (over: Partial<Record<string, any>> = {}) =>
  renderHook(() => useLocalController(props(over), jest.fn(), jest.fn()));
const poolOf = (r: ReturnType<typeof setup>) => r.result.current.packs[0].cards;

describe("useLocalController: rotisserie", () => {
  it("holds the draft's picks and pick clock from the server props", () => {
    const r = setup({
      picks: [{ cardId: "a", playerId: "p0", n: 1 }],
      clock: { playerId: "p1", timer: 31_000 },
    });
    expect(r.result.current.picks).toHaveLength(1);
    expect(r.result.current.clock).toEqual({
      playerId: "p1",
      at: expect.any(Number),
    });
  });

  it("marks only the player on the clock as 'holding'", () => {
    expect(setup().result.current.holding).toEqual([1, 0, 0]);
    expect(setup({ players: seats([2, 2, 2]) }).result.current.holding).toEqual(
      [0, 0, 1],
    );
  });

  it("lets the host start only once every seat is filled", () => {
    const before = { options: { ...props().options, round: 0 } };
    expect(setup(before).result.current.canAdvance).toBe(true);
    expect(
      setup({
        ...before,
        players: seats().map((p, i) =>
          i === 1 ? { ...p, sessionId: null } : p,
        ),
      }).result.current.canAdvance,
    ).toBe(false);
  });

  it("does not offer 'next round' mid-draft", () => {
    expect(setup().result.current.canAdvance).toBe(false);
  });

  describe("claimCard", () => {
    it("applies my own claim everywhere", () => {
      const r = setup();
      act(() => r.result.current.claimCard(claim()));
      const s = r.result.current;

      expect(poolOf(r).map((c) => c.playerId)).toEqual(["p0", null, null]);
      expect(s.players.map((p) => p.pick)).toEqual([2, 1, 1]);
      expect(s.player?.pick).toBe(2);
      expect(s.player?.cards.map((c) => c.id)).toEqual(["a"]);
      expect(s.picks).toEqual([{ cardId: "a", playerId: "p0", n: 1 }]);
      expect((s.game as any).round).toBe(1);
      expect(s.holding).toEqual([0, 1, 0]);
    });

    it("applies someone else's claim without touching my deck", () => {
      const r = setup();
      act(() =>
        r.result.current.claimCard(
          claim({ playerId: "p1", gameCardId: "b", nextPlayerId: "p2", n: 1 }),
        ),
      );
      expect(poolOf(r).map((c) => c.playerId)).toEqual([null, "p1", null]);
      expect(r.result.current.player?.cards).toEqual([]);
      expect(r.result.current.players.map((p) => p.pick)).toEqual([1, 2, 1]);
    });

    it("moves the clock to the next picker, converted to this machine's clock", () => {
      const r = setup();
      const before = Date.now();
      act(() =>
        r.result.current.claimCard(claim({ timer: 31_000, now: 1_000 })),
      );
      const { clock } = r.result.current;
      expect(clock?.playerId).toBe("p1");
      expect(clock?.at).toBeGreaterThanOrEqual(before + 30_000);
      expect(clock?.at).toBeLessThan(Date.now() + 30_000 + 50);
    });

    it("clears the clock and advances the round when the draft ends", () => {
      const r = setup({ players: seats([4, 4, 3]) });
      act(() =>
        r.result.current.claimCard(
          claim({
            playerId: "p2",
            pick: 4,
            n: 9,
            round: 4,
            nextPlayerId: null,
          }),
        ),
      );
      expect(r.result.current.clock).toBeNull();
      expect((r.result.current.game as any).round).toBe(4);
      expect(r.result.current.holding).toEqual([0, 0, 0]);
    });

    it("ignores a replayed claim", () => {
      const r = setup();
      act(() => r.result.current.claimCard(claim()));
      act(() => r.result.current.claimCard(claim()));
      expect(r.result.current.player?.cards).toHaveLength(1);
      expect(r.result.current.picks).toHaveLength(1);
    });
  });

  describe("reloading while claims are arriving", () => {
    it("re-applies a claim that the loaded snapshot didn't include", () => {
      const r = setup();
      // A claim arrives while a reload (taken just before it) is still in flight...
      act(() =>
        r.result.current.claimCard(
          claim({
            gameCardId: "b",
            playerId: "p1",
            n: 2,
            pick: 2,
            nextPlayerId: "p2",
          }),
        ),
      );
      // ...then the older snapshot lands (knows only pick #1)
      act(() =>
        r.result.current.updateLocal(
          props({
            packs: [
              { index: 0, cards: [card("a", "p0"), card("b"), card("c")] },
            ],
            players: seats([2, 1, 1]),
            picks: [{ cardId: "a", playerId: "p0", n: 1 }],
            clock: { playerId: "p1", timer: 31_000 },
          }),
        ),
      );
      expect(poolOf(r).map((c) => c.playerId)).toEqual(["p0", "p1", null]);
      expect(r.result.current.players.map((p) => p.pick)).toEqual([2, 2, 1]);
      expect(r.result.current.picks.map((p) => p.n)).toEqual([1, 2]);
      expect(r.result.current.clock?.playerId).toBe("p2");
    });

    it("puts my own replayed claim into my deck (using the freshly loaded pool)", () => {
      // The page was server-rendered without a pool, so nothing is loaded yet
      const r = setup({ packs: [] });
      act(() => r.result.current.claimCard(claim({ gameCardId: "b" })));
      expect(r.result.current.player?.cards).toEqual([]); // pool unknown, so far

      // The snapshot (taken just before that claim) brings the pool; the claim is replayed
      act(() =>
        r.result.current.updateLocal(
          props({
            packs: [{ index: 0, cards: [card("a"), card("b"), card("c")] }],
            players: seats([1, 1, 1]),
            picks: [],
          }),
        ),
      );
      expect(r.result.current.player?.cards.map((c) => c.id)).toEqual(["b"]);
      expect(poolOf(r).map((c) => c.playerId)).toEqual([null, "p0", null]);
      expect(r.result.current.player?.pick).toBe(2);
    });

    it("does not re-apply claims the snapshot already contains", () => {
      const r = setup();
      act(() => r.result.current.claimCard(claim()));
      act(() =>
        r.result.current.updateLocal(
          props({
            packs: [
              { index: 0, cards: [card("a", "p0"), card("b"), card("c")] },
            ],
            players: seats([2, 1, 1]),
            picks: [{ cardId: "a", playerId: "p0", n: 1 }],
          }),
        ),
      );
      expect(r.result.current.picks).toHaveLength(1);
      expect(r.result.current.players.map((p) => p.pick)).toEqual([2, 1, 1]);
    });

    it("takes the server's pool and clock on reload", () => {
      const r = setup();
      act(() =>
        r.result.current.updateLocal(
          props({
            packs: [
              {
                index: 0,
                cards: [card("a", "p2"), card("b", "p1"), card("c")],
              },
            ],
            picks: [
              { cardId: "b", playerId: "p1", n: 1 },
              { cardId: "a", playerId: "p2", n: 2 },
            ],
            clock: { playerId: "p0", timer: 41_000 },
            now: 11_000,
          }),
        ),
      );
      expect(poolOf(r).map((c) => c.playerId)).toEqual(["p2", "p1", null]);
      expect(r.result.current.picks.map((p) => p.cardId)).toEqual(["b", "a"]);
      expect(r.result.current.clock?.playerId).toBe("p0");
    });
  });
});

describe("useLocalController: rotisserie queue", () => {
  const slots = (...cards: string[]) =>
    cards.map((card) => ({ card, backups: [] as string[] }));
  const queue = [
    { card: "a", backups: ["b"] },
    { card: "c", backups: [] },
  ];

  it("starts with the player's queue and takes the server's on reload", () => {
    const r = setup({ queue });
    expect(r.result.current.queue).toEqual(queue);
    act(() => r.result.current.updateLocal(props({ queue: slots("c") })));
    expect(r.result.current.queue).toEqual(slots("c"));
  });

  it("drops the slots my own pick satisfied, like the server does", () => {
    const r = setup({ queue });
    act(() =>
      r.result.current.claimCard(claim({ gameCardId: "b", playerId: "p0" })),
    );
    expect(r.result.current.queue).toEqual(slots("c")); // 'b' was a backup in the first slot
  });

  it("leaves my queue alone when someone else picks", () => {
    const r = setup({ queue });
    act(() =>
      r.result.current.claimCard(
        claim({ gameCardId: "a", playerId: "p1", nextPlayerId: "p2" }),
      ),
    );
    expect(r.result.current.queue).toEqual(queue);
  });

  it("a reload doesn't undo a queue edit that is still being saved", () => {
    const r = setup({ queue });
    let saved = () => {};
    act(() => {
      saved = r.result.current.startQueueSave();
      r.result.current.setQueue(slots("c", "a")); // the optimistic edit
    });
    act(() => r.result.current.updateLocal(props({ queue }))); // older snapshot
    expect(r.result.current.queue).toEqual(slots("c", "a"));

    // ...once the save is acknowledged, reloads apply again
    act(() => saved());
    act(() => r.result.current.updateLocal(props({ queue })));
    expect(r.result.current.queue).toEqual(queue);
  });

  it("stops protecting an edit whose save never came back", () => {
    const r = setup({ queue });
    const now = Date.now();
    const spy = jest.spyOn(Date, "now").mockReturnValue(now);
    act(() => {
      r.result.current.startQueueSave();
    });
    spy.mockReturnValue(now + 60_000); // a minute later, still no reply
    act(() => r.result.current.updateLocal(props({ queue: slots("c") })));
    spy.mockRestore();
    expect(r.result.current.queue).toEqual(slots("c"));
  });

  it("handles overlapping saves (protected until the last is answered)", () => {
    const r = setup({ queue });
    const done: Array<() => void> = [];
    act(() => {
      done.push(r.result.current.startQueueSave());
      done.push(r.result.current.startQueueSave());
      r.result.current.setQueue(slots("a"));
    });
    act(() => done[0]());
    act(() => r.result.current.updateLocal(props({ queue })));
    expect(r.result.current.queue).toEqual(slots("a")); // one save still out
    act(() => done[1]());
    act(() => r.result.current.updateLocal(props({ queue })));
    expect(r.result.current.queue).toEqual(queue);
  });
});

describe("useLocalController: other draft types are unchanged", () => {
  const booster = (over = {}) =>
    props({
      options: { ...props().options, type: "booster", round: 1 },
      ...over,
    });

  it("does not use rotisserie clocks or picks", () => {
    const r = renderHook(() =>
      useLocalController(booster(), jest.fn(), jest.fn()),
    );
    expect(r.result.current.clock).toBeNull();
    expect(r.result.current.picks).toEqual([]);
  });
  it("keeps the pack-passing 'holding' calculation", () => {
    const r = renderHook(() =>
      useLocalController(booster({ packSize: 15 }), jest.fn(), jest.fn()),
    );
    // Everyone holds a pack at the start of a round (not just one player)
    expect(r.result.current.holding).toEqual([1, 1, 1]);
  });
});

describe("useLocalController: autopick", () => {
  it("starts from the server's per-player flags", () => {
    const r = setup({
      players: seats().map((p, i) => ({ ...p, autopick: i === 1 })),
    });
    expect(r.result.current.players.map((p: any) => p.autopick)).toEqual([
      false,
      true,
      false,
    ]);
  });

  it("updates the player list when anyone's autopick changes", () => {
    const r = setup();
    act(() => r.result.current.setAutopick("p1", true));
    expect(r.result.current.players.map((p: any) => !!p.autopick)).toEqual([
      false,
      true,
      false,
    ]);
    act(() => r.result.current.setAutopick("p1", false));
    expect(r.result.current.players.map((p: any) => !!p.autopick)).toEqual([
      false,
      false,
      false,
    ]);
  });

  it("updates my own player when it's my seat, and leaves it alone otherwise", () => {
    const r = setup();
    act(() => r.result.current.setAutopick("p1", true));
    expect((r.result.current.player as any).autopick).toBeFalsy(); // I'm p0
    act(() => r.result.current.setAutopick("p0", true));
    expect((r.result.current.player as any).autopick).toBe(true);
  });

  it("ignores an unknown player", () => {
    const r = setup();
    const before = r.result.current.players;
    act(() => r.result.current.setAutopick("nobody", true));
    expect(r.result.current.players).toEqual(before);
  });
});
