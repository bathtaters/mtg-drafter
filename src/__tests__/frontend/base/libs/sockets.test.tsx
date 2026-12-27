import { renderHook, act } from "@testing-library/react";
import useSocket from "components/base/libs/sockets";

// A minimal stand-in for a socket.io-client Socket
type Handler = (...args: any[]) => void;
class FakeSocket {
  handlers: Record<string, Handler[]> = {};
  connected = false;
  id = "fake";
  io = { on: jest.fn(), off: jest.fn() };
  disconnect = jest.fn(() => {
    this.connected = false;
  });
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
  /** Simulate the server / transport */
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
import io from "socket.io-client";

const flush = () => act(async () => {});
const latest = () => sockets[sockets.length - 1];

beforeEach(() => {
  sockets.length = 0;
  (io as unknown as jest.Mock).mockClear();
  global.fetch = jest.fn(async () => ({ status: 200 })) as any;
});

function mount(attach = jest.fn(() => jest.fn()), onFail = jest.fn()) {
  const hook = renderHook(
    ({ attach }) =>
      useSocket("/game/abc", "/api/game/abc/socket", attach, onFail),
    { initialProps: { attach } },
  );
  return { ...hook, attach, onFail };
}

describe("useSocket", () => {
  it("connects once on mount and attaches listeners to that socket", async () => {
    const { attach } = mount();
    await flush();
    expect(io).toHaveBeenCalledTimes(1);
    expect(attach).toHaveBeenCalledTimes(1);
    expect(attach).toHaveBeenCalledWith(latest());
  });

  it("re-attaches a changed listener set on the live socket, without reconnecting", async () => {
    const cleanup = jest.fn();
    const first = jest.fn(() => cleanup);
    const { rerender } = mount(first);
    await flush();
    const socket = latest();

    const second = jest.fn(() => jest.fn());
    rerender({ attach: second });
    await flush();

    expect(cleanup).toHaveBeenCalledTimes(1); // old listeners removed
    expect(second).toHaveBeenCalledWith(socket); // new ones on the same socket
    expect(io).toHaveBeenCalledTimes(1);
    expect(socket.disconnect).not.toHaveBeenCalled();
  });

  it("reports connection state and counts (re)connections", async () => {
    const { result } = mount();
    await flush();
    expect(result.current.isConnected).toBe(false);
    expect(result.current.connectionId).toBe(0);

    act(() => latest().connect());
    await flush();
    expect(result.current.isConnected).toBe(true);
    expect(result.current.connectionId).toBe(1);

    act(() => {
      latest().connected = false;
      latest().trigger("disconnect");
    });
    await flush();
    expect(result.current.isConnected).toBe(false);

    act(() => latest().connect()); // socket.io auto-reconnect
    await flush();
    expect(result.current.connectionId).toBe(2);
  });

  it("reconnect() replaces the socket and attaches to the new one", async () => {
    const { result, attach } = mount();
    await flush();
    const old = latest();

    await act(() => result.current.reconnect());
    await flush();

    expect(old.disconnect).toHaveBeenCalled();
    expect(io).toHaveBeenCalledTimes(2);
    expect(latest()).not.toBe(old);
    expect(attach).toHaveBeenLastCalledWith(latest());
    expect(result.current.socket).toBe(latest());
  });

  it("exposes the socket as state so consumers re-render when it changes", async () => {
    const { result } = mount();
    expect(result.current.socket).toBeNull();
    await flush();
    expect(result.current.socket).toBe(latest());
  });

  it("queues emits until connected, then flushes them", async () => {
    const { result } = mount();
    await flush();
    act(() => result.current.emit("pickCard" as never, "p1" as never));
    expect(latest().emit).not.toHaveBeenCalled();

    act(() => latest().connect());
    await act(() => new Promise((r) => setTimeout(r, 150)));
    expect(latest().emit).toHaveBeenCalledWith("pickCard", "p1");
  });

  it("fails without a socket when the endpoint rejects", async () => {
    global.fetch = jest.fn(async () => ({
      status: 400,
      statusText: "Bad",
    })) as any;
    const { result, attach, onFail } = mount();
    await flush();
    expect(io).not.toHaveBeenCalled();
    expect(attach).not.toHaveBeenCalled();
    expect(onFail).toHaveBeenCalledWith(expect.objectContaining({ code: 400 }));
    expect(result.current.socket).toBeNull();
  });

  it("fails without a socket when the endpoint can't be reached", async () => {
    global.fetch = jest.fn(async () => {
      throw new TypeError("Failed to fetch");
    }) as any;
    const { result, attach, onFail } = mount();
    await flush();
    expect(io).not.toHaveBeenCalled();
    expect(attach).not.toHaveBeenCalled();
    expect(onFail).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Unable to establish connection to server",
      }),
    );
    expect(result.current.socket).toBeNull();
  });

  it("disconnects on unmount", async () => {
    const cleanup = jest.fn();
    const { unmount } = mount(jest.fn(() => cleanup));
    await flush();
    const socket = latest();
    unmount();
    expect(socket.disconnect).toHaveBeenCalled();
    expect(cleanup).toHaveBeenCalled();
  });
});
