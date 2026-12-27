/**
 * @jest-environment node
 */

// One booster game: 2 players, round 1 (passing right), 2 packs of 2 cards
const game = { id: "g1", round: 1, roundCount: 3 };
let players: { id: string; pick: number }[] = [];
let cards: {
  id: string;
  packIdx: number;
  playerId: string | null;
  board?: string;
}[] = [];
/** Runs right after the player is read (to simulate a pick landing meanwhile) */
let afterRead: (() => void) | undefined;

const matches = (row: Record<string, any>, where: Record<string, any>) =>
  Object.entries(where).every(
    ([key, value]) => key === "gameId" || row[key] === value,
  );

const tx = {
  player: {
    findUniqueOrThrow: jest.fn(async ({ where }) => {
      const player = players.find(({ id }) => id === where.id)!;
      const result = {
        pick: player.pick,
        game: { ...game, players: players.map((p) => ({ ...p })) },
      };
      afterRead?.();
      return result;
    }),
    updateMany: jest.fn(async ({ where, data }) => {
      const player = players.find((p) => matches(p, where));
      if (player) player.pick += data.pick.increment;
      return { count: player ? 1 : 0 };
    }),
  },
  gameCard: {
    count: jest.fn(
      async ({ where }) => cards.filter((c) => matches(c, where)).length,
    ),
    updateMany: jest.fn(async ({ where, data }) => {
      const card = cards.find((c) => matches(c, where));
      if (card) Object.assign(card, data);
      return { count: card ? 1 : 0 };
    }),
  },
};
jest.mock("backend/libs/db", () => ({
  __esModule: true,
  default: {
    // (A throw rolls back everything written in the transaction)
    $transaction: jest.fn(async (run) => {
      const saved = structuredClone({ players, cards });
      try {
        return await run(tx);
      } catch (err) {
        ({ players, cards } = saved);
        throw err;
      }
    }),
    player: {
      count: jest.fn(async ({ where }) =>
        players.some(({ id }) => id === where.id) ? 1 : 0,
      ),
    },
    logEntry: { create: jest.fn() },
  },
}));

import prisma from "backend/libs/db";
import { pickCard } from "backend/services/game/game.services";

const owner = (cardId: string) =>
  cards.find(({ id }) => id === cardId)?.playerId;

beforeEach(() => {
  jest.clearAllMocks();
  afterRead = undefined;
  players = [
    { id: "p1", pick: 1 },
    { id: "p2", pick: 1 },
  ];
  cards = [
    { id: "a1", packIdx: 0, playerId: null },
    { id: "a2", packIdx: 0, playerId: null },
    { id: "b1", packIdx: 1, playerId: null },
    { id: "b2", packIdx: 1, playerId: null },
  ];
});

describe("pickCard (booster)", () => {
  it("picks a card from the pack the player holds", async () => {
    const result = await pickCard("p1", "a1", "s1");
    expect(result).toEqual({
      id: "p1",
      gameId: "g1",
      pick: 2,
      passingToId: "p2",
    });
    expect(owner("a1")).toBe("p1");
    expect(prisma.logEntry.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ cardId: "a1", data: "1:1" }),
    });
  });

  it("refuses a second quick pick from the same pack", async () => {
    await pickCard("p1", "a1");
    // (p1's next pack hasn't been passed yet, so a2 is still on their screen)
    expect(await pickCard("p1", "a2")).toBe("Card");
    expect(owner("a2")).toBeNull();
    expect(players[0].pick).toBe(2);
  });

  it("refuses a card from a pack the player isn't holding", async () => {
    expect(await pickCard("p1", "b1")).toBe("Card");
    expect(owner("b1")).toBeNull();
    expect(players[0].pick).toBe(1);
  });

  it("refuses a pick when another pick landed after the player was read", async () => {
    afterRead = () => (players[0].pick = 2);
    expect(await pickCard("p1", "a1")).toBe("Card");
    expect(owner("a1")).toBeNull();
    expect(tx.gameCard.updateMany).not.toHaveBeenCalled();
  });

  it("refuses an already picked card", async () => {
    cards[0].playerId = "p2";
    expect(await pickCard("p1", "a1")).toBe("Card");
    expect(players[0].pick).toBe(1);
  });

  it("allows a pick once the next pack is passed", async () => {
    await pickCard("p1", "a1");
    await pickCard("p2", "b1");
    // (Passing right: p1 now holds p2's pack)
    const result = await pickCard("p1", "b2");
    expect(result).toMatchObject({ pick: 3 });
    expect(owner("b2")).toBe("p1");
  });

  it("skips only the held pack, and only once it is empty", async () => {
    await expect(pickCard("p1", 0)).rejects.toThrow(/pickable cards/);
    expect(await pickCard("p1", 1)).toBe("Card");

    cards = cards.filter(({ packIdx }) => packIdx !== 0);
    expect(await pickCard("p1", 0)).toMatchObject({ pick: 2 });
    expect(prisma.logEntry.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ cardId: undefined, data: "1:1" }),
    });
  });

  it("reports a missing player", async () => {
    expect(await pickCard("nobody", "a1")).toBe("Player");
  });
});
