import { renderHook, act } from "@testing-library/react";
import { useGameEmitters } from "components/game/index/services/socket.controller";
import { reloadData } from "components/game/index/basic.controller";

jest.mock("components/game/index/basic.controller", () => ({
  reloadData: jest.fn().mockResolvedValue(undefined),
}));

const slots = (...cards: string[]) =>
  cards.map((card) => ({ card, backups: [] }));

/** act() that never returns the callback's value (a returned promise would be
 *  mistaken for an async act and leak into the next test). */
const run = (fn: () => unknown) =>
  act(() => {
    fn();
  });

const saves = { pending: 0 };

function setup(type: string | null = "rotisserie", withPlayer = true) {
  const emit = jest.fn();
  const local: any = {
    socket: { emit, reconnect: jest.fn() },
    player: withPlayer ? { id: "p0" } : undefined,
    game: { id: "g1", url: "abc", type },
    sessionId: "s0",
    setQueue: jest.fn(),
    setAutopick: jest.fn(),
    startQueueSave: jest.fn(() => {
      saves.pending++;
      return () => {
        saves.pending--;
      };
    }),
    setLoadingPack: jest.fn(),
    updateLocal: jest.fn(),
  };
  const newError = jest.fn();
  const { result } = renderHook(() => useGameEmitters(local, newError));
  /** The ack callback of the n-th emit */
  const ack = (n = 0) => emit.mock.calls[n].at(-1) as (...a: any[]) => unknown;
  return { result, emit, local, newError, ack };
}

beforeEach(() => {
  jest.clearAllMocks();
  saves.pending = 0;
});

describe("setQueue emitter", () => {
  it("updates the screen straight away and saves to the server", () => {
    const { result, emit, local } = setup();
    run(() => result.current.setQueue(slots("a")));
    expect(local.setQueue).toHaveBeenCalledWith(slots("a"));
    expect(emit).toHaveBeenCalledWith(
      "setQueue",
      "p0",
      slots("a"),
      expect.any(Function),
    );
  });

  it("adopts the queue the server says it stored", () => {
    const { result, local, ack } = setup();
    run(() => result.current.setQueue(slots("a", "b")));
    run(() => ack()(slots("a"))); // e.g. 'b' wasn't part of this game
    expect(local.setQueue).toHaveBeenLastCalledWith(slots("a"));
  });

  it("resyncs from the server when the save fails (null over the wire)", () => {
    const { result, ack } = setup();
    run(() => result.current.setQueue(slots("a")));
    run(() => ack()(null));
    expect(reloadData).toHaveBeenCalledTimes(1);
  });

  it("ignores the reply to an edit that has since been superseded", () => {
    const { result, local, ack } = setup();
    run(() => result.current.setQueue(slots("a")));
    run(() => result.current.setQueue(slots("a", "b")));
    local.setQueue.mockClear();

    run(() => ack(0)(slots("a"))); // slow reply to the first edit
    expect(local.setQueue).not.toHaveBeenCalled(); // would have undone the second edit

    run(() => ack(1)(slots("a", "b")));
    expect(local.setQueue).toHaveBeenCalledWith(slots("a", "b"));
  });

  it("doesn't resync for a superseded failure either", () => {
    const { result, ack } = setup();
    run(() => result.current.setQueue(slots("a")));
    run(() => result.current.setQueue(slots("a", "b")));
    run(() => ack(0)(null));
    expect(reloadData).not.toHaveBeenCalled();
  });

  it("tracks saves in flight so reloads don't undo them", () => {
    const { result, ack } = setup();
    run(() => result.current.setQueue(slots("a")));
    run(() => result.current.setQueue(slots("a", "b")));
    expect(saves.pending).toBe(2);

    run(() => ack(0)(slots("a")));
    expect(saves.pending).toBe(1); // superseded acks still count down
    run(() => ack(1)(null)); // even a failed save
    expect(saves.pending).toBe(0);
  });

  it("reports an error when there is no seat", () => {
    const { result, emit, newError, local } = setup("rotisserie", false);
    run(() => result.current.setQueue(slots("a")));
    expect(newError).toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
    expect(local.setQueue).not.toHaveBeenCalled();
  });
});

describe("pickCard emitter", () => {
  const pick = (type: string | null) => {
    const ctx = setup(type);
    run(() => ctx.result.current.pickCard("card1"));
    return ctx;
  };

  it("sends the pick for the player's seat", () => {
    const { emit } = pick("rotisserie");
    expect(emit).toHaveBeenCalledWith(
      "pickCard",
      "p0",
      "card1",
      expect.any(Function),
    );
  });

  it("rotisserie: a successful pick doesn't reload the (huge) pool", () => {
    const { ack, local } = pick("rotisserie");
    run(() => ack()(7));
    expect(reloadData).not.toHaveBeenCalled();
    // the in-flight marker is cleared
    const clear = local.setLoadingPack.mock.calls.at(-1)[0];
    expect(clear(1)).toBe(0);
  });

  it("rotisserie: a failed pick (null over the wire) resyncs and reports it", () => {
    const { ack, newError } = pick("rotisserie");
    run(() => ack()(null));
    expect(newError).toHaveBeenCalled();
    expect(reloadData).toHaveBeenCalledTimes(1);
  });

  it.each(["booster", "cube", null])(
    "%s: still reloads after a pick, as before",
    (type) => {
      const { ack } = pick(type);
      run(() => ack()(7));
      expect(reloadData).toHaveBeenCalledTimes(1);
    },
  );
});

describe("setAutopick emitter", () => {
  it("updates the screen straight away and tells the server (own seat)", () => {
    const { result, emit, local } = setup();
    run(() => result.current.setAutopick("p0", true));
    expect(local.setAutopick).toHaveBeenCalledWith("p0", true);
    expect(emit).toHaveBeenCalledWith("setAutopick", "p0", true, false);
  });

  it("marks a change made by the host for someone else", () => {
    const { result, emit } = setup();
    run(() => result.current.setAutopick("p2", false, true));
    expect(emit).toHaveBeenCalledWith("setAutopick", "p2", false, true);
  });
});
