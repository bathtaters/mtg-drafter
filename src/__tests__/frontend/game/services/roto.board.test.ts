import {
  filterPool,
  matchesText,
  countActiveFilters,
  defaultPoolFilters,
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
    expect(filterPool(cards, { text: "twin", hideTaken: false })).toHaveLength(
      1,
    );
  });
  it("hides taken cards", () => {
    expect(filterPool(cards, { text: "", hideTaken: true })).toHaveLength(2);
  });
  it("combines filters", () => {
    expect(filterPool(cards, { text: "bolt", hideTaken: true })).toHaveLength(
      1,
    );
  });
  it("counts active filters", () => {
    expect(countActiveFilters(defaultPoolFilters)).toBe(0);
    expect(countActiveFilters({ text: " x ", hideTaken: true })).toBe(2);
    expect(countActiveFilters({ text: "  ", hideTaken: false })).toBe(0);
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
