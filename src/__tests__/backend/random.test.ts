import { randomElemWeighted } from "backend/libs/random";

// Pin crypto.randomInt so each draw is deterministic
let nextDraw = 0;
jest.mock("crypto", () => ({
  randomInt: (min: number, max: number) => {
    const value = min + nextDraw;
    if (value >= max) throw new Error(`draw ${value} out of range [${min}, ${max})`);
    return value;
  },
}));

const pick = <K extends string>(weights: Record<K, number>, draw: number) => {
  nextDraw = draw;
  return randomElemWeighted(weights);
};

describe("randomElemWeighted", () => {
  it("can choose every element with equal weights", () => {
    const weights = { a: 1, b: 1, c: 1 };
    expect([0, 1, 2].map((draw) => pick(weights, draw))).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("gives each element as many draws as its weight", () => {
    const weights = { a: 2, b: 1, c: 3 };
    expect([0, 1, 2, 3, 4, 5].map((draw) => pick(weights, draw))).toEqual([
      "a",
      "a",
      "b",
      "c",
      "c",
      "c",
    ]);
  });

  it("works with an array of weighted objects", () => {
    const items = [
      { id: "x", weight: 1 },
      { id: "y", weight: 1 },
    ];
    nextDraw = 0;
    expect(randomElemWeighted(items).id).toBe("x");
    nextDraw = 1;
    expect(randomElemWeighted(items).id).toBe("y");
  });
});
