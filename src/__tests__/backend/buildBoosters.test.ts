/**
 * @jest-environment node
 */
import type { Card, Color } from "@prisma-gen/client";

jest.mock("backend/services/setup/sets.services", () => ({
  getFullSet: jest.fn(),
}));

import { getFullSet } from "backend/services/setup/sets.services";
import buildBoosterPacks from "backend/services/setup/buildBoosters";

const card = (uuid: string, monoColor: Color | null) =>
  ({
    uuid,
    name: uuid,
    setCode: "TST",
    monoColor,
    colors: monoColor ? [monoColor] : [],
  }) as unknown as Card;

// A color-balanced 3-card sheet that lists one card the database doesn't have.
// (3 of the 4 cards that exist are white, so every pack has a repeat to fix)
const inDb = [
  card("w1", "W"),
  card("w2", "W"),
  card("w3", "W"),
  card("u1", "U"),
];
const setData = {
  setCode: "TST",
  data: {
    boosters: [{ contents: { common: 3 }, weight: 1 }],
    boostersTotalWeight: 1,
    sheets: {
      common: {
        cards: { w1: 1, w2: 1, w3: 1, u1: 1, missing: 1 },
        balanceColors: true,
        foil: false,
        allowDuplicates: false,
      },
    },
  },
  cards: Object.fromEntries(inDb.map((c) => [c.uuid, c])),
};

beforeEach(() => {
  (getFullSet as jest.Mock).mockResolvedValue(setData);
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("buildBoosterPacks", () => {
  it("balances colors using only cards that are in the database", async () => {
    // (Many packs, since what gets drawn is random)
    const packs = await buildBoosterPacks(["TST-draft"], 50);

    expect(packs).toHaveLength(50);
    for (const pack of packs) {
      expect(pack).toHaveLength(3);
      expect(pack.map(({ cardId }) => cardId)).not.toContain("missing");
    }
  });
});
