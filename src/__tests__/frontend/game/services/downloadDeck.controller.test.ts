import type { Game, PlayerFull } from "types/game";
import {
  buildDeckExport,
  isDraftedBasic,
} from "components/game/index/services/downloadDeck.controller";

const game = { name: "Test Draft" } as Game;
const noLands = { w: 0, u: 0, b: 0, r: 0, g: 0 };

let id = 0;
const gameCard = (
  name: string,
  board: "main" | "side" = "main",
  extra: Record<string, unknown> = {}
) => ({
  board,
  card: {
    uuid: `uuid-${id++}`,
    name,
    setCode: "ABC",
    number: "1",
    colors: [],
    types: ["Creature"],
    manaValue: 1,
    ...extra,
  },
});

const makePlayer = (
  cards: ReturnType<typeof gameCard>[],
  main = noLands,
  side = noLands
) =>
  ({
    name: "Nick",
    cards,
    basics: { main, side },
  }) as unknown as PlayerFull;

const text = { format: "text", excludeBasics: false } as const;
const arena = { format: "arena", excludeBasics: false } as const;

describe("isDraftedBasic", () => {
  it("matches only the five basic land names", () => {
    ["Plains", "Island", "Swamp", "Mountain", "Forest"].forEach((name) =>
      expect(isDraftedBasic({ name })).toBe(true)
    );
    ["Wastes", "Snow-Covered Forest", "Forest Bear", "forest"].forEach(
      (name) => expect(isDraftedBasic({ name })).toBe(false)
    );
  });
});

describe("text export", () => {
  it("lists names, then lands, then the sideboard", () => {
    const player = makePlayer(
      [gameCard("Bear"), gameCard("Wolf", "side")],
      { ...noLands, g: 3, w: 1 },
      { ...noLands, u: 2 }
    );
    const { filename, text: out } = buildDeckExport({ game, player }, text);
    expect(filename).toBe("Nick - Test Draft Deck");
    expect(out).toBe("Bear\n1 Plains\n3 Forest\n\nSideboard\nWolf\n2 Island\n");
  });

  it("handles empty boards", () => {
    expect(buildDeckExport({ game, player: makePlayer([]) }, text).text).toBe(
      "\nSideboard\n"
    );
    expect(
      buildDeckExport(
        { game, player: makePlayer([], { ...noLands, r: 2 }) },
        text
      ).text
    ).toBe("2 Mountain\n\nSideboard\n");
  });

  it("is the default format", () => {
    const player = makePlayer([gameCard("Bear")]);
    expect(buildDeckExport({ game, player }).text).toBe(
      buildDeckExport({ game, player }, text).text
    );
  });
});

describe("arena export", () => {
  it("aggregates copies and adds set and number", () => {
    const player = makePlayer(
      [
        gameCard("Bear", "main", { setCode: "ABC", number: "12" }),
        gameCard("Bear", "main", { setCode: "ABC", number: "12" }),
        gameCard("Bear", "main", { setCode: "XYZ", number: "3" }),
      ],
      { ...noLands, g: 2 }
    );
    expect(buildDeckExport({ game, player }, arena).text).toBe(
      "Deck\n2 Bear (ABC) 12\n1 Bear (XYZ) 3\n2 Forest\n"
    );
  });

  it("leaves off the set when set or number is missing", () => {
    const player = makePlayer([
      gameCard("Bear", "main", { number: null }),
      gameCard("Wolf", "main", { setCode: null }),
    ]);
    expect(buildDeckExport({ game, player }, arena).text).toBe(
      "Deck\n1 Bear\n1 Wolf\n"
    );
  });

  it("only has a sideboard section when there is one", () => {
    const withSide = makePlayer([gameCard("Bear"), gameCard("Wolf", "side")]);
    expect(buildDeckExport({ game, player: withSide }, arena).text).toBe(
      "Deck\n1 Bear (ABC) 1\n\nSideboard\n1 Wolf (ABC) 1\n"
    );
    const sideLands = makePlayer([gameCard("Bear")], noLands, {
      ...noLands,
      b: 4,
    });
    expect(buildDeckExport({ game, player: sideLands }, arena).text).toBe(
      "Deck\n1 Bear (ABC) 1\n\nSideboard\n4 Swamp\n"
    );
  });
});

describe("excluding drafted basics", () => {
  const cards = () => [
    gameCard("Plains"),
    gameCard("Forest", "side"),
    gameCard("Wastes"),
    gameCard("Snow-Covered Forest", "side"),
    gameCard("Bear"),
  ];

  it("drops the five basics from both boards (text)", () => {
    const player = makePlayer(cards(), { ...noLands, w: 2 });
    expect(
      buildDeckExport({ game, player }, { format: "text", excludeBasics: true })
        .text
    ).toBe("Bear\nWastes\n2 Plains\n\nSideboard\nSnow-Covered Forest");
  });

  it("drops them in the arena format too", () => {
    const player = makePlayer(cards());
    expect(
      buildDeckExport(
        { game, player },
        { format: "arena", excludeBasics: true }
      ).text
    ).toBe(
      "Deck\n1 Bear (ABC) 1\n1 Wastes (ABC) 1\n\nSideboard\n1 Snow-Covered Forest (ABC) 1\n"
    );
  });

  it("keeps them when off", () => {
    const player = makePlayer(cards());
    expect(buildDeckExport({ game, player }, text).text).toContain("Plains");
  });
});
