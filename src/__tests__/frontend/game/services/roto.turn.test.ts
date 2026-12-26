import { getTurnSummary, getTurnLabel } from "components/game/RotoBody/turn.utils";
import { getRotoState } from "components/game/shared/roto.utils";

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
    );
    expect(summary.title).toMatch(/waiting/i);
  });
  it("announces the end", () => {
    expect(getTurnSummary(state(12), 3, null)).toEqual({
      title: "Draft complete",
      detail: "12 picks made",
    });
  });
  it("names who's on the clock and where the draft is", () => {
    expect(getTurnSummary(state(1), 3, "Bob")).toEqual({
      title: "Bob is on the clock",
      detail: "Round 1 of 3 · Pick 2 of 12",
    });
  });
  it("flags a player in autopick mode", () => {
    expect(getTurnSummary(state(1), 3, "Bob", true).title).toBe(
      "Bob is on the clock (autopick)",
    );
  });
});

describe("getTurnLabel", () => {
  it("is one line with the round and who's up", () => {
    expect(getTurnLabel(state(5), 3, "Ann", false)).toBe(
      "Round 2/3 · Ann is on the clock",
    );
    expect(getTurnLabel(state(0), 3, "Ann", true, true)).toBe(
      "Round 1/3 · You're on the clock! (autopick)",
    );
  });
  it("is empty when nothing is on the clock", () => {
    expect(getTurnLabel(state(12), 3, null, false)).toBe("");
    expect(
      getTurnLabel(getRotoState([{ pick: 0 }], { round: 0, roundCount: 3 }), 3, null, false),
    ).toBe("");
  });
});
