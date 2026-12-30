/**
 * @jest-environment node
 */

// 3 seats, 2 rounds: picks 1-3 go seat A->B->C, picks 4-6 go C->B->A
type Seat = {
  id: string;
  sessionId: string | null;
  pick: number;
  timer: bigint | null;
  autopick: boolean;
};
let game: { round: number; roundCount: number; timerBase: number };
let players: Seat[] = [];
let cards: { id: string; playerId: string | null }[] = [];
let log: { playerId: string; cardId?: string; data: string }[] = [];

const tx = {
  game: {
    findUnique: jest.fn(async () => ({
      id: "g1",
      type: "rotisserie",
      pause: null,
      ...game,
      players: players.map((p) => ({ ...p })),
    })),
    update: jest.fn(async ({ data }) => Object.assign(game, data)),
  },
  player: {
    updateMany: jest.fn(async ({ where, data }) => {
      const player = players.find(
        ({ id, pick }) => id === where.id && pick === where.pick,
      );
      if (player) Object.assign(player, data, { pick: player.pick - 1 });
      return { count: player ? 1 : 0 };
    }),
    update: jest.fn(async ({ where, data }) =>
      Object.assign(
        players.find(({ id }) => id === where.id)!,
        data,
      ),
    ),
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
      const saved = structuredClone({ game, players, cards, log });
      try {
        return await run(tx);
      } catch (err) {
        ({ game, players, cards, log } = saved);
        throw err;
      }
    }),
  },
}));

import { undoRotoPick } from "backend/services/roto/roto.services";
import { BOT } from "assets/constants";

const picks = () => players.map(({ pick }) => pick);

beforeEach(() => {
  jest.clearAllMocks();
  // A (a person, on autopick) made pick 1, then bots B and C made picks 2-4
  game = { round: 2, roundCount: 2, timerBase: 1 };
  players = [
    { id: "A", sessionId: "s1", pick: 2, timer: null, autopick: true },
    { id: "B", sessionId: BOT, pick: 2, timer: BigInt(123), autopick: false },
    { id: "C", sessionId: BOT, pick: 3, timer: null, autopick: false },
  ];
  cards = ["A", "B", "C", "C"].map((playerId, i) => ({
    id: `c${i + 1}`,
    playerId,
  }));
  log = cards.map(({ id, playerId }, i) => ({
    playerId: playerId!,
    cardId: id,
    data: `${i < 3 ? 1 : 2}:${i + 1}`,
  }));
});

describe("undoRotoPick", () => {
  it("undoes back to the last pick by a person and gives them the turn", async () => {
    expect(await undoRotoPick("g1", 4, "host")).toEqual({
      playerId: "A",
      n: 1,
      autopickOff: true,
    });
    expect(picks()).toEqual([1, 1, 1]);
    expect(cards.every(({ playerId }) => playerId === null)).toBe(true);
    expect(log.slice(4).map(({ data }) => data)).toEqual([
      "2:-4",
      "1:-3",
      "1:-2",
      "1:-1",
      JSON.stringify({ autopick: false }),
    ]);
    expect(game.round).toBe(1);
    expect(players[0]).toMatchObject({ autopick: false });
    expect(typeof players[0].timer).toBe("bigint");
    expect(players[1].timer).toBeNull(); // (Was on the clock)
  });

  it("stops at a seat a person has taken since it picked", async () => {
    players[1].sessionId = "s2";
    expect(await undoRotoPick("g1", 4, "host")).toMatchObject({
      playerId: "B",
      n: 2,
      autopickOff: false,
    });
    expect(picks()).toEqual([2, 1, 1]);
    expect(cards[0].playerId).toBe("A");
  });

  it("refuses when every seat is a bot", async () => {
    players[0].sessionId = BOT;
    await expect(undoRotoPick("g1", 4, "host")).rejects.toThrow(
      "No pick by a person to undo",
    );
    expect(picks()).toEqual([2, 2, 3]);
    expect(log).toHaveLength(4);
  });

  it("refuses a pick that was already undone", async () => {
    await expect(undoRotoPick("g1", 3, "host")).rejects.toThrow(
      "That pick was already undone",
    );
  });

  it("refuses once the host has ended the draft", async () => {
    game.round = 4;
    players[0].pick = 3; // (Every pick made)
    players[1].pick = 3;
    await expect(undoRotoPick("g1", 6, "host")).rejects.toThrow(
      "The draft is over",
    );
  });
});
