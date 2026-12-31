import {
  parseQueueText,
  queueToText,
} from "components/game/RotoBody/Queue/queueText.utils";
import { rotoLimits } from "assets/constants";

const gameCard = (id: string, name: string, extra: Record<string, any> = {}) =>
  ({ id, playerId: null, card: { name, normalName: null, ...extra } }) as any;

const cards = new Map(
  [
    gameCard("g1", "Lightning Bolt"),
    gameCard("g2", "Sol Ring"),
    gameCard("g3", "Fire // Ice"),
    gameCard("g4", "Jötun Grunt"),
    gameCard("g5", "Urza's Saga"),
    gameCard("g6", "Taken Card", { playerId: "p" }),
    gameCard("g7", "Mox Pearl"),
    gameCard("g8", "Mox Ruby"),
    gameCard("g9", "Mox Jet"),
    gameCard("g10", "Mox Emerald"),
    gameCard("g11", "Mox Sapphire"),
    gameCard("g12", "Flavor Card", { normalName: "flavor alias" }),
  ].map((c) => [c.id, c]),
);
const isTaken = (id: string) => id === "g6";
const parse = (text: string) => parseQueueText(text, cards, isTaken);

describe("queueToText", () => {
  it("writes a line per slot, pick then backups", () => {
    expect(
      queueToText(
        [
          { card: "g1", backups: ["g2", "g3"] },
          { card: "g4", backups: [] },
        ],
        cards,
      ),
    ).toBe("Lightning Bolt | Sol Ring | Fire // Ice\nJötun Grunt");
  });
  it("is empty for an empty queue", () => {
    expect(queueToText([], cards)).toBe("");
  });
});

describe("parseQueueText", () => {
  it("round-trips queueToText", () => {
    const slots = [
      { card: "g1", backups: ["g2", "g3"] },
      { card: "g4", backups: ["g5"] },
    ];
    expect(parse(queueToText(slots, cards)).slots).toEqual(slots);
  });
  it("ignores blank lines, comments and extra spaces", () => {
    expect(
      parse("# my queue\n\n  Lightning Bolt|Sol Ring  \r\n").slots,
    ).toEqual([{ card: "g1", backups: ["g2"] }]);
  });
  it("matches names like the cube list upload", () => {
    expect(
      parse("lightning bolt\nJotun Grunt\nurzas saga\nFire\nflavor alias")
        .slots,
    ).toEqual(
      ["g1", "g4", "g5", "g3", "g12"].map((card) => ({ card, backups: [] })),
    );
  });
  it("skips and lists unknown and taken cards", () => {
    const result = parse("Nope | Lightning Bolt\nTaken Card | Sol Ring");
    expect(result.slots).toEqual([
      { card: "g1", backups: [] },
      { card: "g2", backups: [] },
    ]);
    expect(result.unknown).toEqual(["Nope"]);
    expect(result.taken).toEqual(["Taken Card"]);
  });
  it("keeps to the backup limit", () => {
    const line = [...cards.values()]
      .filter(({ id }) => id !== "g6")
      .map(({ card }) => card.name)
      .join(" | ");
    expect(parse(line).slots[0].backups).toHaveLength(rotoLimits.maxBackups);
  });
  it("clears the queue for empty text", () => {
    expect(parse("  \n")).toEqual({ slots: [], unknown: [], taken: [] });
  });
});
