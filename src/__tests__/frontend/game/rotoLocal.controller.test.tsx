import { renderHook, act } from "@testing-library/react";
import useLocalController from "components/game/index/services/local.controller";
import { useGameEmitters } from "components/game/index/services/socket.controller";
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
const seats = (picks = [1, 1, 1]) =>
  picks.map((pick, index) => ({
    id: `p${index}`,
    name: `Player ${index}`,
    sessionId: `s${index}`,
    pick,
    index,
    autopick: false,
  }));
const slots = (...cards: string[]) =>
  cards.map((card) => ({ card, backups: [] }));

const props = (over: Record<string, any> = {}) =>
  ({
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
    queue: slots("a", "b"),
    sessionId: "s0",
    now: 1_000,
    ...over,
  }) as unknown as ServerSuccess;

const claim = (over: Partial<ClaimUpdate> = {}): ClaimUpdate => ({
  gameCardId: "a",
  playerId: "p0",
  pick: 2,
  n: 1,
  round: 1,
  nextPlayerId: "p1",
  remaining: null,
  paused: false,
  ...over,
});

const setup = (over: Record<string, any> = {}) =>
  renderHook(() => useLocalController(props(over), jest.fn(), jest.fn()));
const poolOf = (r: ReturnType<typeof setup>) => r.result.current.packs[0].cards;

describe("rotisserie claims (local state)", () => {
  it("applies my own claim everywhere, and drops the queue slots it satisfied", () => {
    const r = setup();
    act(() => r.result.current.claimCard(claim()));
    const s = r.result.current;

    expect(poolOf(r).map((c) => c.playerId)).toEqual(["p0", null, null]);
    expect(s.players.map((p) => p.pick)).toEqual([2, 1, 1]);
    expect(s.player?.cards.map((c) => c.id)).toEqual(["a"]);
    expect(s.picks).toEqual([{ cardId: "a", playerId: "p0", n: 1 }]);
    expect(s.holding).toEqual([0, 1, 0]);
    expect(s.queue).toEqual(slots("b"));
  });

  it("applies someone else's claim without touching my deck or queue", () => {
    const r = setup();
    act(() =>
      r.result.current.claimCard(
        claim({ playerId: "p1", gameCardId: "b", nextPlayerId: "p2" }),
      ),
    );
    expect(poolOf(r).map((c) => c.playerId)).toEqual([null, "p1", null]);
    expect(r.result.current.player?.cards).toEqual([]);
    expect(r.result.current.queue).toEqual(slots("a", "b"));
  });

  it("moves the clock to the next picker, on this machine's clock", () => {
    const r = setup();
    const before = Date.now();
    act(() => r.result.current.claimCard(claim({ remaining: 30_000 })));
    const { clock } = r.result.current;
    expect(clock?.playerId).toBe("p1");
    expect(clock?.at).toBeGreaterThanOrEqual(before + 30_000);
    expect(clock?.at).toBeLessThanOrEqual(Date.now() + 30_000);
    expect(clock?.pausedAt).toBeUndefined();
  });

  it("stops the clock when the game is paused", () => {
    const r = setup();
    act(() => r.result.current.claimCard(claim({ remaining: 30_000 })));
    const before = Date.now();
    act(() => r.result.current.pauseGame(123));
    const { clock } = r.result.current;
    expect(clock?.pausedAt).toBeGreaterThanOrEqual(before);
    // (Time left stays as it was)
    expect(clock!.at! - clock!.pausedAt!).toBeLessThanOrEqual(30_000);
    expect(clock!.at! - clock!.pausedAt!).toBeGreaterThan(29_000);
  });

  it("loads a paused clock as stopped with its time left", () => {
    const r = setup({ clock: { playerId: "p0", remaining: 12_000, paused: true } });
    const { clock } = r.result.current;
    expect(clock?.playerId).toBe("p0");
    expect(clock!.at! - clock!.pausedAt!).toBe(12_000);
  });

  it("re-applies a claim that the snapshot loaded after it didn't include", () => {
    const r = setup();
    act(() =>
      r.result.current.claimCard(
        claim({ gameCardId: "b", playerId: "p1", n: 2, nextPlayerId: "p2" }),
      ),
    );
    // The older snapshot lands (it only knows pick #1)
    act(() =>
      r.result.current.updateLocal(
        props({
          packs: [{ index: 0, cards: [card("a", "p0"), card("b"), card("c")] }],
          players: seats([2, 1, 1]),
          picks: [{ cardId: "a", playerId: "p0", n: 1 }],
        }),
      ),
    );
    expect(poolOf(r).map((c) => c.playerId)).toEqual(["p0", "p1", null]);
    expect(r.result.current.picks.map((p) => p.n)).toEqual([1, 2]);
    expect(r.result.current.clock?.playerId).toBe("p2");
  });

  it("applies autopick changes to the player list and my own player", () => {
    const r = setup();
    act(() => r.result.current.setAutopick("p1", true));
    expect(r.result.current.players.map((p) => p.autopick)).toEqual([
      false,
      true,
      false,
    ]);
    act(() => r.result.current.setAutopick("p0", true));
    expect(r.result.current.player?.autopick).toBe(true);
  });
});

describe("setQueue emitter", () => {
  const run = (fn: () => unknown) =>
    act(() => {
      fn();
    });

  function emitters() {
    const emit = jest.fn();
    const local: any = {
      socket: { emit, reconnect: jest.fn() },
      player: { id: "p0" },
      game: { id: "g1", url: "abc", type: "rotisserie" },
      sessionId: "s0",
      setQueue: jest.fn(),
      setLoadingPack: jest.fn(),
      updateLocal: jest.fn(),
    };
    const { result } = renderHook(() => useGameEmitters(local, jest.fn()));
    const ack = (n: number) => emit.mock.calls[n].at(-1);
    return { result, local, ack };
  }

  it("updates the screen straight away, then adopts what the server stored", () => {
    const { result, local, ack } = emitters();
    run(() => result.current.setQueue(slots("a", "b")));
    expect(local.setQueue).toHaveBeenCalledWith(slots("a", "b"));
    run(() => ack(0)(slots("a"))); // e.g. 'b' wasn't part of this game
    expect(local.setQueue).toHaveBeenLastCalledWith(slots("a"));
  });

  it("ignores the reply to an edit that has since been superseded", () => {
    const { result, local, ack } = emitters();
    run(() => result.current.setQueue(slots("a")));
    run(() => result.current.setQueue(slots("a", "b")));
    local.setQueue.mockClear();

    run(() => ack(0)(slots("a"))); // slow reply to the first edit
    expect(local.setQueue).not.toHaveBeenCalled();
  });
});
