import {
  filterPool,
  matchesText,
  parseSearch,
  defaultPoolFilters,
} from "components/game/RotoBody/Pool/pool.utils";
import {
  buildBoard,
  getPlayerPickList,
} from "components/game/RotoBody/Board/board.utils";
import {
  GAP_REM,
  ROUND_REM,
  TILE_REM,
  getCurrentPick,
  getPickStream,
  getTrackOffset,
} from "components/game/RotoBody/PickBar/pickBar.utils";

const card = (over: Record<string, any> = {}) => ({
  name: "Lightning Bolt",
  type: "Instant",
  text: "Lightning Bolt deals 3 damage to any target.",
  ...over,
});
let nextId = 0;
const entry = (playerId: string | null, over = {}) => ({
  id: `gc${++nextId}`,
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
});

describe("search syntax", () => {
  it("keeps quoted phrases together", () => {
    expect(parseSearch('t:creature "enters the battlefield"')).toEqual([
      { field: "type", value: "creature" },
      { field: undefined, value: "enters the battlefield" },
    ]);
  });
  it("treats an unfinished quote as quoting to the end", () => {
    expect(parseSearch('o:"3 dam')).toEqual([{ field: "text", value: "3 dam" }]);
  });
  it("limits a term to one field", () => {
    expect(matchesText(card(), "name:instant")).toBe(false);
    expect(matchesText(card(), "t:instant")).toBe(true);
    expect(matchesText(card(), "o:damage n:bolt")).toBe(true);
    expect(matchesText(card(), "o:instant")).toBe(false);
  });
  it("matches a quoted phrase only as written", () => {
    expect(matchesText(card(), '"3 damage"')).toBe(true);
    expect(matchesText(card(), '"damage 3"')).toBe(false);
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
  it("mine: the player's picks plus the cards they're after", () => {
    const mine = { playerId: "p1", cardIds: new Set([cards[2].id]) };
    const names = (f: Partial<typeof defaultPoolFilters>) =>
      filterPool(cards, { ...defaultPoolFilters, mine: true, ...f }, mine).map(
        (c) => c.card.name,
      );
    expect(names({})).toEqual(["Bolt Twin", "Counterspell"]);
    expect(names({ hideTaken: true })).toEqual(["Counterspell"]);
    // (Spectators have no cards of their own)
    expect(
      filterPool(cards, { ...defaultPoolFilters, mine: true }),
    ).toHaveLength(0);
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
  it("colors: AND needs every selected color, ONLY allows no others", () => {
    expect(names({ colors: ["R", "G"], colorsAll: true })).toEqual(["Gruul Charm"]);
    expect(names({ colors: ["R", "G"], colorsOnly: true })).toEqual([
      "Bolt",
      "Bear",
      "Gruul Charm",
    ]);
    expect(names({ colors: ["G"], colorsOnly: true })).toEqual(["Bear"]);
    expect(names({ colors: ["G"], colorsAll: true, colorsOnly: true })).toEqual(["Bear"]);
    expect(names({ colors: ["C"], colorsAll: true })).toEqual(["Sol Ring", "Forest", "Emrakul"]);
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

  it("types and colors match any face", () => {
    const mdfc = [
      entry(null, {
        name: "Front // Back",
        colors: ["U"],
        types: ["Creature"],
        otherFaces: [{ card: card({ colors: ["B"], types: ["Land"] }) }],
      }),
    ];
    const faces = (f: Partial<typeof defaultPoolFilters>) =>
      filterPool(mdfc, { ...defaultPoolFilters, ...f }).length;
    expect(faces({ types: ["Land"] })).toBe(1);
    expect(faces({ types: ["Other"] })).toBe(0);
    expect(faces({ colors: ["B"] })).toBe(1);
    expect(faces({ colors: ["U", "B"], colorsAll: true })).toBe(1);
    expect(faces({ colors: ["U"], colorsOnly: true })).toBe(0);
  });
});

describe("getPickStream", () => {
  const seats = [{ id: "a" }, { id: "b" }, { id: "c" }];

  it("puts a round marker before each round's picks, in pick order", () => {
    const stream = getPickStream(seats, [], 2);
    expect(stream.map((i) => (i.type === "round" ? `R${i.round}` : i.n))).toEqual(
      ["R1", 1, 2, 3, "R2", 4, 5, 6],
    );
  });

  it("runs even rounds back through the seats", () => {
    const picks = getPickStream(seats, [], 2).flatMap((i) =>
      i.type === "pick" ? [i.playerId] : [],
    );
    expect(picks).toEqual(["a", "b", "c", "c", "b", "a"]);
  });

  it("attaches the pick once it has been made", () => {
    const made = { cardId: "x", playerId: "a", n: 1 };
    const [, first, second] = getPickStream(seats, [made], 1);
    expect(first.type === "pick" && first.pick).toBe(made);
    expect(second.type === "pick" && second.pick).toBeUndefined();
  });
});

describe("getTrackOffset", () => {
  const items = getPickStream([{ id: "a" }, { id: "b" }], [], 2); // R1, 1, 2, R2, 3, 4

  it("centres the first tile after its round marker", () => {
    expect(getTrackOffset(items, 1)).toBeCloseTo(
      ROUND_REM + GAP_REM + TILE_REM / 2,
    );
  });

  it("counts earlier tiles, markers and gaps", () => {
    expect(getTrackOffset(items, 3)).toBeCloseTo(
      ROUND_REM + GAP_REM + 2 * (TILE_REM + GAP_REM) + ROUND_REM + GAP_REM + TILE_REM / 2,
    );
  });

  it("stays on the last tile once the draft is past its end", () => {
    expect(getTrackOffset(items, 99)).toBeCloseTo(getTrackOffset(items, 4));
  });
});

describe("getCurrentPick", () => {
  const state = { picksMade: 2, picksTotal: 6 } as any;
  it("is the pick on the clock, or the last one when over", () => {
    expect(getCurrentPick({ ...state, ended: false })).toBe(3);
    expect(getCurrentPick({ ...state, ended: true })).toBe(6);
  });
});
