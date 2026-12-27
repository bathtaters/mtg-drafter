import { renderHook, act } from "@testing-library/react";
import type { PickAnswer, RotoClockState } from "types/roto";
import { redTimerSeconds } from "assets/constants";
import useRotoController, {
  type RotoArgs,
} from "components/game/RotoBody/roto.controller";

const card = (id: string) => ({
  id,
  foil: false,
  board: "main",
  playerId: null,
  gameId: "g1",
  packIdx: 0,
  cardId: `c-${id}`,
  card: {
    uuid: `c-${id}`,
    name: `Card ${id}`,
    otherFaces: [],
    rarity: "common",
    manaValue: 2,
    types: ["Creature"],
    colors: [],
  },
});
const players = [0, 1].map((index) => ({
  id: `p${index}`,
  name: `Player ${index}`,
  sessionId: `s${index}`,
  pick: 1,
  index,
  autopick: false,
}));

// p0 (me) is on the clock with 30 seconds left
const args = (clock: RotoClockState | null) =>
  ({
    game: {
      id: "g1",
      url: "abc",
      type: "rotisserie",
      round: 1,
      roundCount: 3,
      pause: null,
    },
    player: { ...players[0], cards: [], basics: {} },
    players,
    packs: [{ index: 0, cards: [card("a"), card("b")] }],
    picks: [],
    clock,
    queue: [],
    loadingPack: false,
    setQueue: jest.fn(),
    pickCard: jest.fn(),
    swapCard: jest.fn(),
    setAutopick: jest.fn(),
    notify: jest.fn(),
    pickAnswerRef: { current: () => undefined },
  }) as unknown as RotoArgs;

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe("rotisserie picking when time is up", () => {
  it("can pick while there's time on the clock", () => {
    const a = args({ playerId: "p0", at: Date.now() + 30_000 });
    const r = renderHook(() => useRotoController(a));
    expect(r.result.current.canAct).toBe(true);
  });

  it("can't pick once this browser's clock runs out", () => {
    const a = args({ playerId: "p0", at: Date.now() + 2_000 });
    const r = renderHook(() => useRotoController(a));
    expect(r.result.current.canAct).toBe(true);
    act(() => jest.advanceTimersByTime(3_000));
    expect(r.result.current.timeUp).toBe(true);
    expect(r.result.current.canAct).toBe(false);
  });

  it("can't pick once the server asks, even with time left here", () => {
    const a = args({ playerId: "p0", at: Date.now() + 30_000 });
    const r = renderHook(() => useRotoController(a));

    let answer: ReturnType<PickAnswer>;
    act(() => {
      answer = (a.pickAnswerRef.current as PickAnswer)(1);
    });
    expect(answer).toBeUndefined(); // (Nothing selected or queued)
    expect(r.result.current.canAct).toBe(false);

    // A click that slips through doesn't send a pick
    act(() => r.result.current.setSelectedId("a"));
    act(() => r.result.current.clickPick());
    expect(a.pickCard).not.toHaveBeenCalled();
  });

  it("answers with the selected card", () => {
    const a = args({ playerId: "p0", at: Date.now() + 30_000 });
    const r = renderHook(() => useRotoController(a));
    act(() => r.result.current.setSelectedId("b"));
    expect((a.pickAnswerRef.current as PickAnswer)(1)).toBe("b");
  });

  it("can pick again on the next turn", () => {
    const a = args({ playerId: "p0", at: Date.now() + 30_000 });
    const r = renderHook((props: RotoArgs) => useRotoController(props), {
      initialProps: a,
    });
    act(() => {
      (a.pickAnswerRef.current as PickAnswer)(1);
    });
    expect(r.result.current.canAct).toBe(false);

    // Snake order (p0, p1, p1, p0): p0 is up again for pick 4, fresh clock
    const picked = [
      { ...players[0], pick: 2 },
      { ...players[1], pick: 3 },
    ];
    r.rerender({
      ...a,
      players: picked,
      player: { ...a.player, pick: 2 },
      clock: { playerId: "p0", at: Date.now() + 30_000 },
    } as RotoArgs);
    expect(r.result.current.state.picksMade).toBe(3);
    expect(r.result.current.isMyTurn).toBe(true);
    expect(r.result.current.canAct).toBe(true);
  });

  it("isn't time-up in an untimed draft", () => {
    const a = args({ playerId: "p0", at: undefined });
    const r = renderHook(() => useRotoController(a));
    act(() => jest.advanceTimersByTime(60_000));
    expect(r.result.current.timeUp).toBe(false);
    expect(r.result.current.canAct).toBe(true);
  });
});

describe("the card picked for you, once your clock is in the red", () => {
  const lowClock = () => ({
    playerId: "p0",
    at: Date.now() + (redTimerSeconds - 1) * 1000,
  });

  it("isn't shown while there's plenty of time", () => {
    const a = args({ playerId: "p0", at: Date.now() + 60_000 });
    const r = renderHook(() => useRotoController(a));
    expect(r.result.current.autopickCardId).toBeUndefined();
  });

  it("shows autopick's guess", () => {
    const a = args(lowClock());
    const r = renderHook(() => useRotoController(a));
    expect(r.result.current.autopickSource).toBe("guess");
    expect(["a", "b"]).toContain(r.result.current.autopickCardId);
  });

  it("shows the selected card, which is what gets picked", () => {
    const a = args(lowClock());
    const r = renderHook(() => useRotoController(a));
    act(() => r.result.current.setSelectedId("b"));
    expect(r.result.current.autopickSource).toBe("selected");
    expect(r.result.current.autopickCardId).toBe("b");
  });

  it("shows the queue's next card ahead of the selected one", () => {
    const a = {
      ...args(lowClock()),
      queue: [{ card: "a", backups: [] }],
    } as RotoArgs;
    const r = renderHook(() => useRotoController(a));
    act(() => r.result.current.setSelectedId("b"));
    expect(r.result.current.autopickSource).toBe("queue");
    expect(r.result.current.autopickCardId).toBe("a");
  });

  it("isn't shown when it's someone else's clock", () => {
    const a = args({ ...lowClock(), playerId: "p1" });
    const r = renderHook(() =>
      useRotoController({
        ...a,
        players: [
          { ...players[0], pick: 2 },
          { ...players[1], pick: 1 },
        ],
      } as RotoArgs),
    );
    expect(r.result.current.isMyTurn).toBe(false);
    expect(r.result.current.autopickCardId).toBeUndefined();
  });
});
