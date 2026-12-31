/**
 * @jest-environment node
 */

// Stands in for the database
let game = { hostId: "host", type: "rotisserie", round: 1, roundCount: 3 };
let isWatcher = 1;
let hasJoined = 1;

jest.mock("backend/libs/db", () => ({
  __esModule: true,
  default: {
    watcher: { count: jest.fn(() => ({ run: () => isWatcher })) },
    game: { findUnique: jest.fn(() => ({ run: () => game })) },
    logEntry: {
      count: jest.fn(() => ({ run: () => hasJoined })),
      create: jest.fn(async () => ({})),
    },
    $transaction: jest.fn(async (queries: { run: () => unknown }[]) =>
      queries.map((query) => query.run()),
    ),
  },
}));

import prisma from "backend/libs/db";
import { canView } from "backend/services/game/log.services";

const view = () => canView("g1", "watcher", "p1", "main");

beforeEach(() => {
  jest.clearAllMocks();
  game = { hostId: "host", type: "rotisserie", round: 1, roundCount: 3 };
  isWatcher = 1;
  hasJoined = 1;
});

describe("canView", () => {
  it("lets a former roto player view a deck mid-draft, without logging it", async () => {
    expect(await view()).toBeNull();
    expect(prisma.logEntry.create).not.toHaveBeenCalled();
  });

  it("still requires a watcher or host for roto", async () => {
    isWatcher = 0;
    expect(await view()).toBe("NOAUTH");
  });

  it("keeps the lock for booster drafts", async () => {
    game = { ...game, type: "booster" };
    expect(await view()).toBe("PLAYER");

    hasJoined = 0;
    expect(await view()).toBeNull();
    expect(prisma.logEntry.create).toHaveBeenCalledTimes(1);
  });
});
