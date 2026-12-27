import type { BasicLands, GameCardFull } from "types/game";
import getAutoLands from "components/base/services/autoLands.service";

/** A main-board spell with this mana cost */
const spell = (manaCost: string | null, board = "main") =>
  ({ board, card: { types: ["Creature"], manaCost } }) as GameCardFull;

/** `count` copies of a spell */
const spells = (count: number, manaCost: string | null) =>
  Array.from({ length: count }, () => spell(manaCost));

const total = (lands: BasicLands["main"]) =>
  Object.values(lands).reduce((sum, n) => sum + n, 0);

describe("getAutoLands", () => {
  it("splits the lands by each color's share of the pips", () => {
    // 2 white pips for each blue one, 15 lands to fill a 40-card deck
    const deck = [
      ...spells(10, "{1}{W}{W}"),
      ...spells(10, "{U}"),
      ...spells(5, "{3}"),
    ];
    const lands = getAutoLands(deck, 40, 0) as BasicLands;
    expect(lands.main).toEqual({ w: 10, u: 5, b: 0, r: 0, g: 0 });
  });

  it("always adds up to the lands needed", () => {
    // Even thirds of 17 (5.67 each): rounding each alone would give 18
    const deck = [
      ...spells(7, "{W}"),
      ...spells(7, "{U}"),
      ...spells(7, "{B}"),
      ...spells(2, "{3}"),
    ];
    const lands = getAutoLands(deck, 40, 0) as BasicLands;
    expect(total(lands.main)).toBe(17);
    expect(lands.main).toEqual({ w: 6, u: 6, b: 5, r: 0, g: 0 });
  });

  it("gives the extra land to the color closest to earning it", () => {
    // 17 lands, pips 5 W / 4 U / 1 B: shares 8.5 / 6.8 / 1.7
    const deck = [
      ...spells(5, "{W}"),
      ...spells(4, "{U}"),
      ...spells(1, "{B}"),
      ...spells(13, "{1}"),
    ];
    const lands = getAutoLands(deck, 40, 0) as BasicLands;
    expect(lands.main).toEqual({ w: 8, u: 7, b: 2, r: 0, g: 0 });
  });

  it("splits evenly (still adding up) when there are no colored pips", () => {
    // 17 lands, 3.4 each: rounding each alone would give 15
    const lands = getAutoLands(spells(23, "{2}"), 40, 0) as BasicLands;
    expect(total(lands.main)).toBe(17);
    expect(lands.main).toEqual({ w: 4, u: 4, b: 3, r: 3, g: 3 });
  });

  it("counts both colors of hybrid pips, and ignores the sideboard", () => {
    const deck = [
      ...spells(10, "{W/U}"),
      spell("{G}{G}{G}", "side"),
      ...spells(10, "{1}"),
    ];
    const lands = getAutoLands(deck, 40, 0) as BasicLands;
    expect(lands.main).toEqual({ w: 10, u: 10, b: 0, r: 0, g: 0 });
  });

  it("gives every color the sideboard count", () => {
    const lands = getAutoLands(spells(23, "{R}"), 40, 5) as BasicLands;
    expect(lands.side).toEqual({ w: 5, u: 5, b: 5, r: 5, g: 5 });
  });

  it("explains when the main board is already too big", () => {
    expect(getAutoLands(spells(41, "{R}"), 40, 0)).toMatch(
      /larger than deck size/,
    );
  });
});
