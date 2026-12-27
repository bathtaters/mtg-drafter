/**
 * @jest-environment node
 */

// One game's players, as the round update leaves them
let players: { pick: number; timer: number | null }[] = [];
jest.mock("backend/libs/db", () => ({
  __esModule: true,
  default: {
    game: {
      update: jest.fn(async ({ data }) => {
        players = players.map((p) => ({
          ...p,
          ...data.players.updateMany.data,
        }));
        return { round: data.round, roundCount: 3 };
      }),
    },
    logEntry: { create: jest.fn() },
  },
}));

import { nextRound } from "backend/services/game/game.services";

describe("nextRound", () => {
  it("starts every player's pick count and clock over", async () => {
    // The host moved on while one player was still picking (their clock was running)
    players = [
      { pick: 16, timer: null },
      { pick: 14, timer: Date.now() - 5_000 },
    ];

    expect(await nextRound("g1", 2, "host")).toBe(2);
    expect(players).toEqual([
      { pick: 1, timer: null },
      { pick: 1, timer: null },
    ]);
  });
});
