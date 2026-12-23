import { renderHook, act } from "@testing-library/react";
import useBasicGameController from "components/game/index/basic.controller";
import type { ServerSuccess } from "types/game";

// ---- mocks ----
type Handler = (...args: any[]) => void;
class FakeSocket {
  handlers: Record<string, Handler[]> = {};
  connected = false;
  id = "fake";
  io = { on: jest.fn(), off: jest.fn() };
  disconnect = jest.fn();
  emit = jest.fn();
  on(event: string, handler: Handler) {
    (this.handlers[event] ??= []).push(handler);
    return this;
  }
  off(event?: string, handler?: Handler) {
    if (!event) this.handlers = {};
    else if (!handler) delete this.handlers[event];
    else
      this.handlers[event] = (this.handlers[event] ?? []).filter(
        (h) => h !== handler,
      );
    return this;
  }
  trigger(event: string, ...args: any[]) {
    (this.handlers[event] ?? []).slice().forEach((h) => h(...args));
  }
  connect() {
    this.connected = true;
    this.trigger("connect");
  }
}
const sockets: FakeSocket[] = [];
jest.mock("socket.io-client", () => ({
  __esModule: true,
  default: jest.fn(() => {
    const s = new FakeSocket();
    sockets.push(s);
    return s;
  }),
}));
// nanoid ships as ES modules Jest can't load (used for alert ids)
jest.mock("nanoid", () => ({
  nanoid: () => `id-${Math.random().toString(36).slice(2)}`,
}));
jest.mock("next/router", () => ({
  useRouter: () => ({ asPath: "/game/abc" }),
}));
// (stable functions, like the real hook: a new `fetch` every render would
// rebuild the socket listeners every render and hide stale-handler bugs)
const gameLog = { fetch: jest.fn(), setEnabled: jest.fn() };
jest.mock("components/game/GameLog/log.controller", () => ({
  __esModule: true,
  default: () => gameLog,
}));
import io from "socket.io-client";

// ---- fixtures ----
const lands = { w: 0, u: 0, b: 0, r: 0, g: 0 };
const seats = [
  { id: "p0", name: "Ann", sessionId: "s0", pick: 1, index: 0 },
  { id: "p1", name: "Bob", sessionId: null, pick: 1, index: 1 }, // the empty seat we will take
];
const ME = "mySessionAAAAAAAAAAAA";

const snapshot = (seated: boolean): ServerSuccess =>
  ({
    options: {
      id: "g1",
      name: "Draft",
      url: "abc",
      type: "cube",
      round: 1,
      roundCount: 3,
      pause: null,
      timerBase: null,
      hostId: "s0",
      watchKey: null,
      watchers: [],
      banned: [],
    },
    players: seated ? [seats[0], { ...seats[1], sessionId: ME }] : seats,
    packs: [],
    packSize: 15,
    player: seated
      ? {
          ...seats[1],
          sessionId: ME,
          cards: [],
          basics: { main: lands, side: lands },
          timer: null,
        }
      : null,
    sessionId: ME,
    now: Date.now(),
  }) as unknown as ServerSuccess;

const flush = () => act(async () => {});
const socket = () => sockets[sockets.length - 1];
const gameFetches = () =>
  (global.fetch as jest.Mock).mock.calls.filter(([url]) =>
    String(url).includes("/api/game/abc/all"),
  ).length;

beforeEach(() => {
  sockets.length = 0;
  (io as unknown as jest.Mock).mockClear();
  global.fetch = jest.fn(async (url: string) =>
    String(url).includes("/all")
      ? { status: 200, json: async () => snapshot(false) }
      : { status: 200, json: async () => ({}) },
  ) as any;
});

async function mountUnseated() {
  const hook = renderHook(() => useBasicGameController(snapshot(false)));
  await flush();
  act(() => socket().connect());
  await flush();
  return hook;
}

/** What the setStatus emitter callback does after the server seats us */
async function takeSeat(result: {
  current: ReturnType<typeof useBasicGameController>;
}) {
  const seated = snapshot(true);
  await act(async () => {
    result.current.updatePlayer(() => seated.player as any);
    result.current.updateLocal(seated);
  });
}

describe("useBasicGameController: connection sync", () => {
  it("loads the game once when the socket connects and clears the loading overlay", async () => {
    const { result } = await mountUnseated();
    expect(gameFetches()).toBe(1);
    expect(result.current.loadingAll).toBe(0);
    expect(result.current.loadingPack).toBe(0);
    expect(result.current.isConnected).toBe(true);
  });

  it("does not load before the socket has connected", async () => {
    renderHook(() => useBasicGameController(snapshot(false)));
    await flush();
    expect(gameFetches()).toBe(0);
  });

  it("re-syncs after an automatic reconnect", async () => {
    await mountUnseated();
    act(() => {
      socket().connected = false;
      socket().trigger("disconnect");
    });
    act(() => socket().connect());
    await flush();
    expect(gameFetches()).toBe(2);
    expect(io).toHaveBeenCalledTimes(1); // same socket, socket.io reconnected it
  });
});

describe("useBasicGameController: taking a seat after the page loaded", () => {
  it("does not reconnect or reload just because the player changed", async () => {
    const { result } = await mountUnseated();
    await takeSeat(result);
    expect(result.current.player?.id).toBe("p1");
    expect(gameFetches()).toBe(1); // only the connect-time load
    expect(io).toHaveBeenCalledTimes(1);
    expect(socket().disconnect).not.toHaveBeenCalled();
  });

  it("still hears about a pack being passed to the new seat (regression)", async () => {
    const { result } = await mountUnseated();
    await takeSeat(result);
    const before = gameFetches();

    // Ann picks, and the pack moves to my seat
    await act(async () => socket().trigger("updatePick", "p0", 2, "p1"));
    expect(gameFetches()).toBe(before + 1);
  });

  it("ignores packs passed to other seats", async () => {
    const { result } = await mountUnseated();
    await takeSeat(result);
    const before = gameFetches();
    await act(async () => socket().trigger("updatePick", "p1", 2, "p0"));
    expect(gameFetches()).toBe(before);
  });

  it("keeps a single set of listeners after re-attaching", async () => {
    const { result } = await mountUnseated();
    await takeSeat(result);
    expect(socket().handlers["updatePick"]).toHaveLength(1);
    expect(socket().handlers["updateRound"]).toHaveLength(1);
  });
});

describe("useBasicGameController: autopick events", () => {
  it("updates the player list live, without reconnecting or reloading", async () => {
    const { result } = await mountUnseated();
    const before = gameFetches();

    await act(async () => socket().trigger("updateAutopick", "p0", true));
    expect(result.current.players.find((p) => p.id === "p0")?.autopick).toBe(
      true,
    );

    await act(async () => socket().trigger("updateAutopick", "p0", false));
    expect(result.current.players.find((p) => p.id === "p0")?.autopick).toBe(
      false,
    );

    expect(gameFetches()).toBe(before);
    expect(io).toHaveBeenCalledTimes(1);
  });

  it("keeps a single listener for it after re-attaching", async () => {
    const { result } = await mountUnseated();
    await takeSeat(result);
    expect(socket().handlers["updateAutopick"]).toHaveLength(1);
  });
});

describe("useBasicGameController: the connection is left alone", () => {
  it("never reconnects, whatever happens in the game, while the URL is unchanged", async () => {
    const { result, rerender } = await mountUnseated();
    const fetchesAfterConnect = gameFetches();

    // A busy stretch of a draft: lots of events, state changes and re-renders
    await act(async () => {
      socket().trigger("updateName", "p0", "Ann the Great");
      socket().trigger("updateSlot", "p1", "someoneElse");
      socket().trigger("updatePick", "p0", 2, "p1");
      socket().trigger("updateWatcher", "watcherSession", true, "Wes");
      socket().trigger("updateGame", { name: "Renamed" });
    });
    await takeSeat(result);
    await act(async () => {
      socket().trigger("updateName", "p1", "Bob the Great");
      result.current.setSidebar(true);
      result.current.newToast({ message: "hi", theme: "info" });
    });
    for (let i = 0; i < 5; i++) rerender();
    await flush();

    expect(io).toHaveBeenCalledTimes(1);
    expect(socket().disconnect).not.toHaveBeenCalled();
    expect(sockets).toHaveLength(1);
    // None of that needed a data load beyond the one made at connect time
    expect(gameFetches()).toBe(fetchesAfterConnect);
  });

  it("reconnects when the game URL changes (a different game)", async () => {
    const hook = renderHook(
      ({ url }) =>
        useBasicGameController({
          ...snapshot(false),
          options: { ...snapshot(false).options, url },
        } as ServerSuccess),
      { initialProps: { url: "abc" } },
    );
    await flush();
    act(() => socket().connect());
    await flush();
    const first = socket();

    hook.rerender({ url: "xyz" });
    await flush();
    expect(first.disconnect).toHaveBeenCalled();
    expect(io).toHaveBeenCalledTimes(2);
  });
});
