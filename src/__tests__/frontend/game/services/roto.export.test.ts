import {
  buildPicksTable,
  buildPoolTable,
  buildQueueTable,
  toHtmlTable,
  toTsv,
} from "components/game/RotoBody/export.utils";

const gameCard = (id: string, card: Record<string, any>) =>
  ({ id, playerId: null, card: { colors: [], ...card } }) as any;

const bolt = gameCard("g1", {
  name: "Lightning Bolt",
  colors: ["R"],
  type: "Instant",
  manaValue: 1,
  scryfallId: "sf1",
});
const ring = gameCard("g2", { name: "Sol Ring", type: "Artifact", manaValue: 1 });
const charm = gameCard("g3", {
  name: "Gruul Charm",
  colors: ["R", "G"],
  manaValue: null,
});
const cards = new Map([bolt, ring, charm].map((c) => [c.id, c]));

describe("buildPicksTable", () => {
  const players = [{ id: "a", name: "Ann" }, { id: "b", name: "" }];
  const picks = [
    { cardId: "g1", playerId: "a", n: 1 },
    { cardId: "g2", playerId: "b", n: 2 },
    { cardId: "g3", playerId: "b", n: 3 },
  ];
  const table = buildPicksTable(players, picks, cards, 2);
  const text = table.map((row) => row.map((c) => c.text));

  it("has a header of seat names and a row per round in snake order", () => {
    expect(text[0]).toEqual(["Round", "Ann", "Seat 2"]);
    expect(text[1][0]).toBe("R1 →");
    expect(text[2][0]).toBe("R2 ←");
  });
  it("puts card (colors) in the cell of its pick", () => {
    expect(text[1].slice(1)).toEqual(["Lightning Bolt (R)", "Sol Ring"]);
    expect(text[2].slice(1)).toEqual(["", "Gruul Charm (RG)"]);
  });
  it("links cards that have a Scryfall id", () => {
    expect(table[1][1].href).toBe("https://scryfall.com/card/sf1");
    expect(table[1][2].href).toBeUndefined();
  });
});

describe("buildPoolTable", () => {
  const table = buildPoolTable([bolt, charm], { g1: { name: "Ann" } });
  it("lists a row per card with its details and who took it", () => {
    expect(table.map((row) => row.map((c) => c.text))).toEqual([
      ["Card", "Colors", "Type", "MV", "Picked by"],
      ["Lightning Bolt", "R", "Instant", "1", "Ann"],
      ["Gruul Charm", "RG", "", "", ""],
    ]);
  });
});

describe("buildQueueTable", () => {
  it("lists each slot's card then its backups to the right", () => {
    const slots = [
      { card: "g1", backups: ["g2", "g3"] },
      { card: "g3", backups: [] },
    ];
    expect(
      buildQueueTable(slots, cards).map((row) => row.map((c) => c.text)),
    ).toEqual([
      ["Queue Number", "Card Name", "Backup(s)"],
      ["1", "Lightning Bolt", "Sol Ring", "Gruul Charm"],
      ["2", "Gruul Charm"],
    ]);
  });
});

describe("toTsv / toHtmlTable", () => {
  const table = [
    [{ text: "A" }, { text: "B" }],
    [{ text: "x\ty\nz" }, { text: "R&D <1>", href: 'http://a/?q="1"&r=2' }],
  ];
  it("joins with tabs and newlines, flattening whitespace inside cells", () => {
    expect(toTsv(table)).toBe("A\tB\nx y z\tR&D <1>");
  });
  it("escapes text and links, with th for the header", () => {
    expect(toHtmlTable(table)).toBe(
      '<table><tr><th>A</th><th>B</th></tr><tr><td>x\ty\nz</td>' +
        '<td><a href="http://a/?q=&quot;1&quot;&amp;r=2">R&amp;D &lt;1&gt;</a></td></tr></table>',
    );
  });
});
