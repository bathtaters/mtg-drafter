import { getTurnSummary } from "components/game/RotoBody/turn.utils";
import { getRotoState, getPicksUntil } from "components/game/shared/roto.utils";

const game = { round: 1, roundCount: 3 };
const state = (made: number, seats = 4) =>
  getRotoState(
    [...Array(seats)].map((_, s) => ({
      pick:
        1 +
        [...Array(made)].filter((_, n) => {
          const round = Math.floor(n / seats) + 1;
          const pos = n % seats;
          return (round % 2 === 1 ? pos : seats - 1 - pos) === s;
        }).length,
    })),
    game,
  );

describe("getTurnSummary", () => {
  it("explains a draft that has not started", () => {
    const summary = getTurnSummary(
      getRotoState([{ pick: 0 }], { round: 0, roundCount: 3 }),
      3,
      null,
      false,
      -1,
    );
    expect(summary.title).toMatch(/waiting/i);
    expect(summary.isMine).toBe(false);
  });
  it("announces the end", () => {
    const summary = getTurnSummary(state(12), 3, null, false, -1);
    expect(summary.title).toBe("Draft complete");
    expect(summary.detail).toBe("12 picks made");
  });
  it("tells the picker it's their turn", () => {
    const summary = getTurnSummary(state(0), 3, "Ann", true, 0);
    expect(summary).toEqual({
      title: "You're on the clock!",
      detail: "Round 1 of 3 · Pick 1 of 12",
      isMine: true,
    });
  });
  it("names who's on the clock and how far away you are", () => {
    const s = state(1); // seat 1 on the clock; seat 0 picks again in round 2
    expect(
      getTurnSummary(s, 3, "Bob", false, getPicksUntil(s, 0, 4, 3)),
    ).toEqual({
      title: "Bob is on the clock",
      detail: "Round 1 of 3 · Pick 2 of 12 · 6 picks until your turn",
      isMine: false,
    });
  });
  it("says when you're up next", () => {
    const s = state(1); // seat 1 on the clock, seat 2 follows
    const until = getPicksUntil(s, 2, 4, 3);
    expect(until).toBe(1);
    expect(getTurnSummary(s, 3, "Bob", false, until).detail).toMatch(
      /up next$/,
    );
  });
  it("counts the pick on the clock when you're two away", () => {
    const s = state(0);
    const until = getPicksUntil(s, 2, 4, 3);
    expect(getTurnSummary(s, 3, "Ann", false, until).detail).toMatch(
      /2 picks until your turn$/,
    );
  });
  it("omits the schedule when the player has no turns left", () => {
    expect(getTurnSummary(state(2), 3, "Cat", false, -1).detail).toBe(
      "Round 1 of 3 · Pick 3 of 12",
    );
  });
  it("falls back when the name is unknown", () => {
    expect(getTurnSummary(state(0), 3, undefined, false, 2).title).toBe(
      "A player is on the clock",
    );
  });
});

describe("getTurnSummary: autopick", () => {
  it("flags a player on the clock who is in autopick mode", () => {
    expect(getTurnSummary(state(1), 3, "Bob", false, 2, true).title).toBe(
      "Bob is on the clock (autopick)",
    );
  });
  it("flags my own turn too", () => {
    expect(getTurnSummary(state(0), 3, "Ann", true, 0, true).title).toBe(
      "You're on the clock! (autopick)",
    );
  });
  it("says nothing extra otherwise", () => {
    expect(getTurnSummary(state(1), 3, "Bob", false, 2, false).title).toBe(
      "Bob is on the clock",
    );
    expect(getTurnSummary(state(1), 3, "Bob", false, 2).title).toBe(
      "Bob is on the clock",
    );
  });
  it("doesn't mention it before the start or after the end", () => {
    expect(getTurnSummary(state(12), 3, null, false, -1, true).title).toBe(
      "Draft complete",
    );
  });
});
