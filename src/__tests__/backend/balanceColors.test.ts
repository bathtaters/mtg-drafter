/**
 * @jest-environment node
 */
import type { Card, Color } from "@prisma-gen/client";
import balanceColors from "backend/services/setup/balanceColors";

/** A card of one color (null = colorless or multicolor) */
const card = (uuid: string, monoColor: Color | null): Card =>
  ({
    uuid,
    name: uuid,
    setCode: "TST",
    monoColor,
    colors: monoColor ? [monoColor] : [],
  }) as unknown as Card;

/** `count` cards of a color, named after it */
const cardsOf = (monoColor: Color | null, count: number, from = 0) =>
  Array.from({ length: count }, (_, i) =>
    card(`${monoColor ?? "other"}${from + i}`, monoColor),
  );

const countColors = (pack: Card[]) =>
  pack.reduce<Record<string, number>>((counts, { monoColor }) => {
    const key = monoColor ?? "other";
    counts[key] = (counts[key] ?? 0) + 1;
    return counts;
  }, {});

/** The pool (each card weighted 1) and its card lookup */
const setPool = (poolCards: Card[]) => ({
  pool: Object.fromEntries(poolCards.map(({ uuid }) => [uuid, 1])),
  cards: Object.fromEntries(poolCards.map((c) => [c.uuid, c])),
});

// Silence "unable to balance" warnings from setups that can't fully balance
beforeEach(() => jest.spyOn(console, "warn").mockImplementation(() => {}));
afterEach(() => jest.restoreAllMocks());

describe("balanceColors: too many of one color", () => {
  it("swaps the extra cards for the least common colors", () => {
    // 7 white, 1 of each other color, 2 colorless: white is over the max (4)
    const pack = [
      ...cardsOf("W", 7),
      ...cardsOf("U", 1),
      ...cardsOf("B", 1),
      ...cardsOf("R", 1),
      ...cardsOf("G", 1),
      ...cardsOf(null, 2),
    ];
    const { pool, cards } = setPool([
      ...pack,
      ...cardsOf("U", 5, 1),
      ...cardsOf("B", 5, 1),
      ...cardsOf("R", 5, 1),
      ...cardsOf("G", 5, 1),
    ]);

    const counts = countColors(balanceColors([...pack], pool, cards));
    expect(counts.W).toBeLessThanOrEqual(4);
    // (Every color keeps at least one, and the pack keeps its size)
    for (const color of ["W", "U", "B", "R", "G"])
      expect(counts[color]).toBeGreaterThanOrEqual(1);
    expect(Object.values(counts).reduce((a, b) => a + b)).toBe(pack.length);
  });

  it("can replace with colorless/multicolor cards when those are least common", () => {
    // 6 white, 2 of each other color, no colorless: "other" is the least common
    const pack = [
      ...cardsOf("W", 6),
      ...cardsOf("U", 2),
      ...cardsOf("B", 2),
      ...cardsOf("R", 2),
      ...cardsOf("G", 2),
    ];
    const { pool, cards } = setPool([...pack, ...cardsOf(null, 5)]);

    const counts = countColors(balanceColors([...pack], pool, cards));
    expect(counts.W).toBeLessThanOrEqual(4);
    expect(counts.other).toBeGreaterThanOrEqual(2);
  });

  it("leaves a balanced pack alone", () => {
    const pack = [
      ...cardsOf("W", 3),
      ...cardsOf("U", 3),
      ...cardsOf("B", 3),
      ...cardsOf("R", 3),
      ...cardsOf("G", 2),
      ...cardsOf(null, 1),
    ];
    const { pool, cards } = setPool([...pack, ...cardsOf("G", 5, 2)]);

    expect(balanceColors([...pack], pool, cards)).toEqual(pack);
  });
});

describe("balanceColors: fewer cards than colors", () => {
  const colorsIn = (pack: Card[]) =>
    pack.map(({ monoColor }) => monoColor ?? "other");
  const isUnique = (pack: Card[]) =>
    new Set(colorsIn(pack)).size === pack.length;

  it("makes every card a different color", () => {
    const pack = cardsOf("W", 3);
    const { pool, cards } = setPool([
      ...pack,
      ...cardsOf("U", 2),
      ...cardsOf("B", 2),
      ...cardsOf("R", 2),
      ...cardsOf("G", 2),
    ]);

    const balanced = balanceColors([...pack], pool, cards);
    expect(balanced).toHaveLength(3);
    expect(isUnique(balanced)).toBe(true);
    // (The first white card stays)
    expect(balanced[0].uuid).toBe("W0");
  });

  it("keeps one colorless/multicolor card at most", () => {
    const pack = [...cardsOf(null, 2), ...cardsOf("U", 1)];
    const { pool, cards } = setPool([...pack, ...cardsOf("R", 2)]);

    const balanced = balanceColors([...pack], pool, cards);
    expect(colorsIn(balanced).sort()).toEqual(["R", "U", "other"]);
  });

  it("leaves a pack of different colors alone", () => {
    const pack = [...cardsOf("W", 1), ...cardsOf("U", 1), ...cardsOf(null, 1)];
    const { pool, cards } = setPool([...pack, ...cardsOf("G", 2)]);

    expect(balanceColors([...pack], pool, cards)).toEqual(pack);
  });

  it("gives up (keeping the pack) when the pool has no missing colors", () => {
    const pack = cardsOf("W", 2);
    const { pool, cards } = setPool([...pack, ...cardsOf("W", 3, 2)]);

    const balanced = balanceColors([...pack], pool, cards);
    expect(balanced).toHaveLength(2);
    expect(console.warn).toHaveBeenCalled();
  });
});
