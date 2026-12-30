import type { BasicPlayer } from "types/game";
import {
  getRotoUndoData,
  getUndoData,
} from "components/game/HostModal/host.controller";
import { BOT } from "assets/constants";

const game = { round: 1, roundCount: 3 };
const players = [
  { id: "p1", name: "Ann", sessionId: "s1", pick: 3 },
  { id: "p2", name: null, sessionId: BOT, pick: 3 },
  { id: "p3", name: "Cat", sessionId: "s3", pick: 1 },
] as BasicPlayer[];

describe("getUndoData", () => {
  it("undoes the selected player's last pick", () => {
    expect(getUndoData(game, players, "p1")).toEqual({
      message: expect.stringMatching(/^Undo Ann's round 1, pick 2\?/),
      pick: 2,
    });
  });
  it("has nothing to undo for bots, or before a pick", () => {
    expect(getUndoData(game, players, "p2").disabled).toMatch(
      /^Seat 2 is a bot/,
    );
    expect(getUndoData(game, players, "p2").pick).toBeUndefined();
    expect(getUndoData(game, players, "p3").pick).toBeUndefined();
  });
  it("has nothing to undo outside a round", () => {
    expect(
      getUndoData({ ...game, round: 4 }, players, "p1").pick,
    ).toBeUndefined();
    expect(
      getUndoData({ ...game, round: 0 }, players, "p1").pick,
    ).toBeUndefined();
  });
});

describe("getRotoUndoData", () => {
  // (Snake order for 3 seats: picks 1-3 = seats 1-3, picks 4-6 = seats 3-1)
  it("names the last person to pick, past any bots", () => {
    expect(getRotoUndoData(players, 1).message).toMatch(/^Undo Ann's pick 1\?/);
    // (Pick 2 was a bot's: undoing it goes back to Ann's pick 1)
    expect(getRotoUndoData(players, 2)).toMatchObject({
      message: expect.stringMatching(/^Undo Ann's pick 1\?/),
      pick: 2,
    });
    expect(getRotoUndoData(players, 3).message).toMatch(/^Undo Cat's pick 3\?/);
  });
  it("has nothing to undo without a person's pick", () => {
    const bots = players.map((p) => ({ ...p, sessionId: BOT }));
    expect(getRotoUndoData(bots, 3)).toEqual({
      disabled: "No pick by a person to undo",
    });
    expect(getRotoUndoData(players, 0).pick).toBeUndefined();
  });
});
