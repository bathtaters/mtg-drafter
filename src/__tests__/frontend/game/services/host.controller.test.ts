import type { BasicPlayer } from "types/game";
import { getUndoData } from "components/game/HostModal/host.controller";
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
      label: "Undo Ann's last pick",
      confirm: "Click again to undo Ann's last pick",
      pick: 2,
    });
  });
  it("has nothing to undo without a selection, for bots, or before a pick", () => {
    expect(getUndoData(game, players).pick).toBeUndefined();
    expect(getUndoData(game, players, "p2").label).toMatch(/^Seat 2 is a bot/);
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
