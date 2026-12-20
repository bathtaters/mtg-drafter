import {
  filterPool,
  matchesText,
  countActiveFilters,
  defaultPoolFilters,
  toggleOption,
  valueBucket,
} from "components/game/RotoBody/Pool/pool.utils";
import {
  buildBoard,
  getPlayerPickList,
} from "components/game/RotoBody/Board/board.utils";

const card = (over: Record<string, any> = {}) => ({
  name: "Lightning Bolt",
  type: "Instant",
  text: "Lightning Bolt deals 3 damage to any target.",
  ...over,
});
const entry = (playerId: string | null, over = {}) => ({
  playerId,
  card: card(over),
});

describe("matchesText", () => {
  it("matches everything when empty", () => {
    expect(matchesText(card(), "")).toBe(true);
    expect(matchesText(card(), "   ")).toBe(true);
  });
  it("searches name, type line and rules text, case-insensitively", () => {
    expect(matchesText(card(), "BOLT")).toBe(true);
    expect(matchesText(card(), "instant")).toBe(true);
    expect(matchesText(card(), "3 damage")).toBe(true);
    expect(matchesText(card(), "counterspell")).toBe(false);
  });
  it("requires every word, in any order", () => {
    expect(matchesText(card(), "damage bolt")).toBe(true);
    expect(matchesText(card(), "bolt flying")).toBe(false);
  });
  it("ignores accents", () => {
    expect(matchesText(card({ name: "Lim-Dûl's Vault" }), "lim-dul")).toBe(
      true,
    );
    expect(matchesText(card({ name: "Lim-Dul's Vault" }), "dûl")).toBe(true);
  });
  it("finds text on the other face of a double-faced card", () => {
    const dfc = card({
      name: "Delver of Secrets",
      type: "Creature — Human Wizard",
      text: "",
      otherFaces: [
        {
          card: card({
            name: "Insectile Aberration",
            type: "Creature — Human Insect",
            text: "Flying",
          }),
        },
      ],
    });
    expect(matchesText(dfc, "flying")).toBe(true);
    expect(matchesText(dfc, "insectile")).toBe(true);
    expect(matchesText(dfc, "trample")).toBe(false);
  });
  it("handles cards with missing fields", () => {
    expect(matchesText({ name: "Plains" }, "plains")).toBe(true);
    expect(
      matchesText({ name: "Plains", type: null, text: null }, "swamp"),
    ).toBe(false);
  });
});

describe("filterPool", () => {
  const cards = [
    entry(null, { name: "Bolt" }),
    entry("p1", { name: "Bolt Twin" }),
    entry(null, {
      name: "Counterspell",
      type: "Instant",
      text: "Counter target spell.",
    }),
  ];
  it("returns everything with default filters", () => {
    expect(filterPool(cards, defaultPoolFilters)).toHaveLength(3);
  });
  it("filters by text", () => {
    expect(
      filterPool(cards, { ...defaultPoolFilters, text: "twin" }),
    ).toHaveLength(1);
  });
  it("hides taken cards", () => {
    expect(
      filterPool(cards, { ...defaultPoolFilters, hideTaken: true }),
    ).toHaveLength(2);
  });
  it("combines filters", () => {
    expect(
      filterPool(cards, {
        ...defaultPoolFilters,
        text: "bolt",
        hideTaken: true,
      }),
    ).toHaveLength(1);
  });
  it("counts active filters", () => {
    expect(countActiveFilters(defaultPoolFilters)).toBe(0);
    expect(
      countActiveFilters({
        ...defaultPoolFilters,
        text: " x ",
        hideTaken: true,
      }),
    ).toBe(2);
    expect(countActiveFilters({ ...defaultPoolFilters, text: "  " })).toBe(0);
  });
});

describe("buildBoard", () => {
  const players = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const picks = [
    { cardId: "c1", playerId: "a", n: 1 },
    { cardId: "c2", playerId: "b", n: 2 },
    { cardId: "c3", playerId: "c", n: 3 },
    { cardId: "c4", playerId: "c", n: 4 },
  ];

  it("has a row per round and a cell per seat", () => {
    const board = buildBoard(players, picks, 3);
    expect(board).toHaveLength(3);
    board.forEach((row) => expect(row.cells).toHaveLength(3));
  });
  it("numbers cells in snake order", () => {
    const board = buildBoard(players, [], 3);
    expect(board[0].cells.map((c) => c.n)).toEqual([1, 2, 3]);
    expect(board[1].cells.map((c) => c.n)).toEqual([6, 5, 4]);
    expect(board[2].cells.map((c) => c.n)).toEqual([7, 8, 9]);
    expect(board.map((r) => r.ascending)).toEqual([true, false, true]);
  });
  it("places each pick in the cell for its pick number", () => {
    const board = buildBoard(players, picks, 3);
    expect(board[0].cells.map((c) => c.pick?.cardId)).toEqual([
      "c1",
      "c2",
      "c3",
    ]);
    expect(board[1].cells.map((c) => c.pick?.cardId)).toEqual([
      undefined,
      undefined,
      "c4",
    ]);
    expect(board[1].cells[2].playerId).toBe("c"); // seat c picked #3 and #4 back to back
  });
  it("handles no rounds / no players", () => {
    expect(buildBoard(players, [], 0)).toEqual([]);
    expect(buildBoard([], [], 2)).toEqual([
      { round: 1, ascending: true, cells: [] },
      { round: 2, ascending: false, cells: [] },
    ]);
  });
});

describe("getPlayerPickList", () => {
  it("returns a player's picks in draft order", () => {
    const picks = [
      { cardId: "x", playerId: "a", n: 7 },
      { cardId: "y", playerId: "b", n: 2 },
      { cardId: "z", playerId: "a", n: 1 },
    ];
    expect(getPlayerPickList(picks, "a").map((p) => p.cardId)).toEqual([
      "z",
      "x",
    ]);
    expect(getPlayerPickList(picks, "nobody")).toEqual([]);
  });
});

describe("attribute filters", () => {
  const pool = [
    entry(null, {
      name: "Bolt",
      colors: ["R"],
      types: ["Instant"],
      manaValue: 1,
      rarity: "common",
    }),
    entry(null, {
      name: "Counterspell",
      colors: ["U"],
      types: ["Instant"],
      manaValue: 2,
      rarity: "common",
    }),
    entry(null, {
      name: "Bear",
      colors: ["G"],
      types: ["Creature"],
      manaValue: 2,
      rarity: "uncommon",
    }),
    entry(null, {
      name: "Gruul Charm",
      colors: ["R", "G"],
      types: ["Instant"],
      manaValue: 2,
      rarity: "uncommon",
    }),
    entry(null, {
      name: "Sol Ring",
      colors: [],
      types: ["Artifact"],
      manaValue: 1,
      rarity: "uncommon",
    }),
    entry(null, {
      name: "Forest",
      colors: [],
      types: ["Land"],
      manaValue: 0,
      rarity: "common",
    }),
    entry(null, {
      name: "Emrakul",
      colors: [],
      types: ["Creature"],
      manaValue: 15,
      rarity: "mythic",
    }),
    entry(null, {
      name: "Odd Thing",
      colors: ["B"],
      types: ["Conspiracy"],
      manaValue: 0,
      rarity: "special",
    }),
    entry(null, {
      name: "Mystery",
      colors: ["W"],
      types: undefined,
      manaValue: undefined,
      rarity: null,
    }),
  ];
  const names = (f: Partial<typeof defaultPoolFilters>) =>
    filterPool(pool, { ...defaultPoolFilters, ...f }).map((c) => c.card.name);

  it("colors: any selected color, multicolor counts for each of its colors", () => {
    expect(names({ colors: ["R"] })).toEqual(["Bolt", "Gruul Charm"]);
    expect(names({ colors: ["R", "U"] })).toEqual([
      "Bolt",
      "Counterspell",
      "Gruul Charm",
    ]);
    expect(names({ colors: ["G"] })).toEqual(["Bear", "Gruul Charm"]);
  });
  it("colors: C is colorless", () => {
    expect(names({ colors: ["C"] })).toEqual(["Sol Ring", "Forest", "Emrakul"]);
    expect(names({ colors: ["C", "U"] })).toContain("Counterspell");
  });

  it("types: any selected type", () => {
    expect(names({ types: ["Instant"] })).toEqual([
      "Bolt",
      "Counterspell",
      "Gruul Charm",
    ]);
    expect(names({ types: ["Creature", "Land"] })).toEqual([
      "Bear",
      "Forest",
      "Emrakul",
    ]);
  });
  it("types: Other catches cards with none of the listed types", () => {
    expect(names({ types: ["Other"] })).toEqual(["Odd Thing", "Mystery"]);
  });

  it("mana value: exact buckets, with 7+ grouped", () => {
    expect(names({ values: [1] })).toEqual(["Bolt", "Sol Ring"]);
    expect(names({ values: [0, 1] })).toEqual([
      "Bolt",
      "Sol Ring",
      "Forest",
      "Odd Thing",
    ]);
    expect(names({ values: [7] })).toEqual(["Emrakul"]);
  });
  it("a card with no mana value matches no mana value filter (but shows with none)", () => {
    expect(names({ values: [0] })).not.toContain("Mystery");
    expect(names({ values: [0, 1, 2, 3, 4, 5, 6, 7] })).not.toContain(
      "Mystery",
    );
    expect(names({})).toContain("Mystery");
  });
  it("valueBucket", () => {
    expect([0, 1, 6, 7, 8, 15].map(valueBucket)).toEqual([0, 1, 6, 7, 7, 7]);
    expect(valueBucket(null)).toBe(0);
    expect(valueBucket(undefined)).toBe(0);
    expect(valueBucket(2.5)).toBe(2); // split/fractional costs round down
  });

  it("rarity: bonus, special and unknown count as other", () => {
    expect(names({ rarities: ["mythic"] })).toEqual(["Emrakul"]);
    expect(names({ rarities: ["uncommon", "mythic"] })).toEqual([
      "Bear",
      "Gruul Charm",
      "Sol Ring",
      "Emrakul",
    ]);
    expect(names({ rarities: ["other"] })).toEqual(["Odd Thing", "Mystery"]);
  });

  it("groups combine with AND", () => {
    expect(names({ colors: ["R"], types: ["Instant"], values: [2] })).toEqual([
      "Gruul Charm",
    ]);
    expect(
      names({ colors: ["G"], types: ["Instant"], rarities: ["common"] }),
    ).toEqual([]);
  });
  it("combine with text and hide-taken too", () => {
    const withTaken = [
      entry("p1", { name: "Taken Charm", colors: ["R"], text: "" }),
      ...pool.map((c) => ({ ...c, card: { ...c.card, text: "" } })),
    ];
    const result = (f: Partial<typeof defaultPoolFilters>) =>
      filterPool(withTaken, { ...defaultPoolFilters, ...f }).map(
        (c) => c.card.name,
      );

    expect(result({ colors: ["R"], text: "charm" })).toEqual([
      "Taken Charm",
      "Gruul Charm",
    ]);
    expect(result({ colors: ["R"], text: "charm", hideTaken: true })).toEqual([
      "Gruul Charm",
    ]);
  });

  it("counts each active group once", () => {
    expect(
      countActiveFilters({
        ...defaultPoolFilters,
        colors: ["R", "G"],
        types: ["Land"],
      }),
    ).toBe(2);
    expect(
      countActiveFilters({
        ...defaultPoolFilters,
        colors: ["R"],
        values: [1, 2],
        rarities: ["rare"],
        text: "x",
        hideTaken: true,
      }),
    ).toBe(5);
  });
});

describe("toggleOption", () => {
  it("adds and removes without mutating", () => {
    const list = ["a"];
    expect(toggleOption(list, "b")).toEqual(["a", "b"]);
    expect(toggleOption(list, "a")).toEqual([]);
    expect(list).toEqual(["a"]);
  });
});
