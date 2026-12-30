/**
 * @jest-environment node
 */

// One booster game: 3 seats, round 1 (passing p1 -> p2 -> p3)
const game = { id: "g1", round: 1, roundCount: 3 };
type Seat = { id: string; name: string; sessionId: string; pick: number };
let players: Seat[] = [];
let cards: { id: string; playerId: string | null }[] = [];
let log: { playerId: string; cardId?: string; data: string }[] = [];

const tx = {
  player: {
    findUnique: jest.fn(async ({ where }) =>
      players.some(({ id }) => id === where.id)
        ? { game: { ...game, players: players.map((p) => ({ ...p })) } }
        : null,
    ),
    updateMany: jest.fn(async ({ where, data }) => {
      const player = players.find(
        ({ id, pick }) => id === where.id && pick === where.pick,
      );
      if (player) player.pick -= data.pick.decrement;
      return { count: player ? 1 : 0 };
    }),
  },
  gameCard: {
    updateMany: jest.fn(async ({ where, data }) => {
      const card = cards.find(
        ({ id, playerId }) => id === where.id && playerId === where.playerId,
      );
      if (card) Object.assign(card, data);
      return { count: card ? 1 : 0 };
    }),
  },
  logEntry: {
    findFirst: jest.fn(async ({ where }) => {
      const entry = log.findLast(
        ({ playerId, data }) =>
          playerId === where.playerId && data === where.data,
      );
      return entry ? { cardId: entry.cardId } : null;
    }),
    create: jest.fn(async ({ data }) => log.push(data)),
  },
};
jest.mock("backend/libs/db", () => ({
  __esModule: true,
  default: {
    // (A throw rolls back everything written in the transaction)
    $transaction: jest.fn(async (run) => {
      const saved = structuredClone({ players, cards, log });
      try {
        return await run(tx);
      } catch (err) {
        ({ players, cards, log } = saved);
        throw err;
      }
    }),
  },
}));

import { undoPick } from "backend/services/game/game.services";
import { BOT } from "assets/constants";

const owner = (cardId: string) =>
  cards.find(({ id }) => id === cardId)?.playerId;

beforeEach(() => {
  jest.clearAllMocks();
  // p1 picked c1, then bot p2 picked c2 from the same pack
  players = [
    { id: "p1", name: "Ann", sessionId: "s1", pick: 2 },
    { id: "p2", name: "Bot", sessionId: BOT, pick: 3 },
    { id: "p3", name: "Cat", sessionId: "s3", pick: 2 },
  ];
  cards = [
    { id: "c0", playerId: "p2" },
    { id: "c1", playerId: "p1" },
    { id: "c2", playerId: "p2" },
    { id: "c3", playerId: "p3" },
  ];
  log = [
    { playerId: "p1", cardId: "c1", data: "1:1" },
    { playerId: "p2", cardId: "c0", data: "1:1" },
    { playerId: "p2", cardId: "c2", data: "1:2" },
    { playerId: "p3", cardId: "c3", data: "1:1" },
  ];
});

describe("undoPick (booster)", () => {
  it("undoes the pick and the bot picks made from that pack since", async () => {
    await undoPick("g1", "p1", 1, "host");
    expect(players.map(({ pick }) => pick)).toEqual([1, 2, 2]);
    expect([owner("c0"), owner("c1"), owner("c2")]).toEqual(["p2", null, null]);
    expect(log.slice(4)).toEqual([
      expect.objectContaining({ playerId: "p2", cardId: "c2", data: "1:-2" }),
      expect.objectContaining({ playerId: "p1", cardId: "c1", data: "1:-1" }),
    ]);
  });

  it("stops at a person who already picked from the pack", async () => {
    players[1].sessionId = "s2"; // (No longer a bot)
    await expect(undoPick("g1", "p1", 1, "host")).rejects.toThrow(
      "Bot has already picked from this pack",
    );
    expect(players.map(({ pick }) => pick)).toEqual([2, 3, 2]);
    expect(owner("c1")).toBe("p1");
  });

  it("undoes a pick a bot made once a person has its seat", async () => {
    players[1].sessionId = "s2";
    await undoPick("g1", "p2", 2, "host");
    expect(players[1].pick).toBe(2);
    expect(owner("c2")).toBeNull();
  });

  it("refuses a pick that was already undone", async () => {
    await undoPick("g1", "p1", 1, "host");
    await expect(undoPick("g1", "p1", 1, "host")).rejects.toThrow(
      "No pick to undo this round",
    );
    await expect(undoPick("g1", "p3", 2, "host")).rejects.toThrow(
      "That pick was already undone",
    );
  });

  it("refuses bot seats", async () => {
    await expect(undoPick("g1", "p2", 2, "host")).rejects.toThrow(/Bots/);
  });
});
