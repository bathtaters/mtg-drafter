/**
 * @jest-environment node
 */
import { BOT } from "assets/constants";

// The seats table (one game), read and written inside the transaction
let seats: { id: string; gameId: string; sessionId: string | null }[] = [];
const tx = {
  player: {
    findUnique: jest.fn(
      async ({ where }) => seats.find(({ id }) => id === where.id) ?? null,
    ),
    count: jest.fn(
      async ({ where }) =>
        seats.filter(
          (s) =>
            s.gameId === where.gameId &&
            s.sessionId === where.sessionId &&
            s.id !== where.NOT.id,
        ).length,
    ),
    update: jest.fn(async ({ where, data }) => {
      const seat = seats.find(({ id }) => id === where.id)!;
      Object.assign(seat, data);
      return { ...seat };
    }),
  },
  logEntry: { create: jest.fn() },
};
jest.mock("backend/libs/db", () => ({
  __esModule: true,
  default: { $transaction: jest.fn((run) => run(tx)) },
}));

import { setStatus } from "backend/services/game/player.services";
import { SeatError } from "backend/utils/game/player.utils";

const join = (id: string, sessionId: string, expected: string | null) =>
  setStatus(id, sessionId, false, null, expected);

beforeEach(() => {
  jest.clearAllMocks();
  seats = [
    { id: "p1", gameId: "g1", sessionId: null },
    { id: "p2", gameId: "g1", sessionId: null },
    { id: "p3", gameId: "g1", sessionId: "s3" },
  ];
});

describe("setStatus (seats)", () => {
  it("joins an empty seat and logs it", async () => {
    const player = await join("p1", "s1", null);
    expect(player?.sessionId).toBe("s1");
    expect(tx.logEntry.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ playerId: "p1", action: "join" }),
    });
  });

  it("refuses a seat someone else took since it was checked", async () => {
    // (Two people joining at once: the other got there first)
    seats[0].sessionId = "s2";
    await expect(join("p1", "s1", null)).rejects.toThrow("Seat is taken");
    expect(seats[0].sessionId).toBe("s2");
    expect(tx.player.update).not.toHaveBeenCalled();
    // (Refused straight away, not retried)
    expect(tx.player.findUnique).toHaveBeenCalledTimes(1);
  });

  it("refuses a second seat for the same person", async () => {
    await join("p1", "s1", null);
    await expect(join("p2", "s1", null)).rejects.toThrow(SeatError);
    expect(seats[1].sessionId).toBeNull();
  });

  it("lets someone rejoin their own seat", async () => {
    await expect(join("p3", "s3", "s3")).resolves.toMatchObject({
      sessionId: "s3",
    });
  });

  it("lets bots fill any number of seats", async () => {
    await join("p1", BOT, null);
    await expect(join("p2", BOT, null)).resolves.toMatchObject({
      sessionId: BOT,
    });
  });

  it("leaves a seat, unless it changed hands since it was checked", async () => {
    await expect(setStatus("p3", "s3", true, null, "s9")).rejects.toThrow(
      "Seat has changed",
    );
    expect(seats[2].sessionId).toBe("s3");

    await setStatus("p3", "s3", true, null, "s3");
    expect(seats[2].sessionId).toBeNull();
  });
});
