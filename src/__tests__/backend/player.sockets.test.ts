/**
 * @jest-environment node
 */
import type {
  GameNamespace,
  GameSocket,
} from "backend/controllers/game.socket.d";

jest.mock("backend/libs/auth", () => ({ getExisitingSessionId: () => "s1" }));
jest.mock("backend/libs/db", () => ({ __esModule: true, default: {} }));
jest.mock("backend/services/game/player.services", () => ({
  getPlayerGame: jest.fn(async () => ({
    id: "g1",
    type: "Cube",
    round: 1,
    roundCount: 3,
    hostId: "host",
    seatSessionId: null,
  })),
  setStatus: jest.fn(async () => ({ id: "p1", sessionId: "s1", gameId: "g1" })),
}));
jest.mock("backend/services/game/game.services", () => ({
  checkBanOrLock: jest.fn(async () => false),
}));
jest.mock("backend/services/game/auth.services", () => ({
  assertHost: jest.fn(),
}));
jest.mock("backend/services/game/log.services", () => ({
  getHasViewed: jest.fn(async () => false),
  setWatcher: jest.fn(),
}));
jest.mock("backend/services/game/game.sockets", () => ({
  handleBotPicks: jest.fn(),
}));
jest.mock("backend/services/roto/roto.sockets", () => ({
  resetSeat: jest.fn(),
}));

import addPlayerListeners from "backend/services/game/player.sockets";
import { setWatcher } from "backend/services/game/log.services";

/** Listen as the signed-in session "s1"; returns the registered handlers */
function connect() {
  const handlers: Record<string, (...args: any[]) => Promise<void>> = {};
  const socket = {
    on: jest.fn((event, handler) => (handlers[event] = handler)),
    emit: jest.fn(),
    request: {},
    data: { isRoto: false, sessionId: "s1" },
  };
  const io = { emit: jest.fn() };
  addPlayerListeners(
    io as unknown as GameNamespace,
    socket as unknown as GameSocket,
    "s1",
  );
  return { handlers, socket, io };
}

beforeEach(() => jest.clearAllMocks());

describe("setStatus listener", () => {
  it("replies once, with the seat, when a watcher takes a seat", async () => {
    (setWatcher as jest.Mock).mockResolvedValue(1); // (Was watching)
    const { handlers, io } = connect();
    const callback = jest.fn();

    await handlers.setStatus("p1", "join", false, callback);

    expect(io.emit).toHaveBeenCalledWith(
      "updateWatcher",
      "s1",
      false,
      undefined,
    );
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith(
      expect.objectContaining({ id: "p1", sessionId: "s1" }),
    );
  });

  it("replies once, with the seat, when someone else takes a seat", async () => {
    (setWatcher as jest.Mock).mockResolvedValue(0); // (Wasn't watching)
    const { handlers, io } = connect();
    const callback = jest.fn();

    await handlers.setStatus("p1", "join", false, callback);

    expect(io.emit).not.toHaveBeenCalledWith(
      "updateWatcher",
      expect.anything(),
      expect.anything(),
      expect.anything(),
    );
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith(
      expect.objectContaining({ id: "p1" }),
    );
  });
});
