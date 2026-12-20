import "@testing-library/jest-dom";
import { render, screen, fireEvent, within } from "@testing-library/react";
import RotoBody from "components/game/RotoBody/RotoBody";
import type { GameCardFull, Game, PlayerFull, BasicPlayer } from "types/game";

const lands = { w: 0, u: 0, b: 0, r: 0, g: 0 };

const poolCard = (
  id: string,
  name: string,
  over: Record<string, any> = {},
  card: Record<string, any> = {},
) =>
  ({
    id,
    foil: false,
    board: "main",
    playerId: null,
    gameId: "g1",
    packIdx: 0,
    cardId: `c-${id}`,
    ...over,
    card: {
      uuid: `c-${id}`,
      name,
      type: "Instant",
      text: "Does a thing.",
      manaCost: "{R}",
      colors: ["R"],
      types: ["Instant"],
      rarity: "common",
      manaValue: 1,
      layout: "normal",
      img: null,
      otherFaces: [],
      ...card,
    },
  }) as unknown as GameCardFull;

const seats: BasicPlayer[] = [
  { id: "p0", name: "Ann", sessionId: "s0", pick: 1, index: 0 },
  { id: "p1", name: "Bob", sessionId: "s1", pick: 1, index: 1 },
  { id: "p2", name: "Cat", sessionId: "s2", pick: 1, index: 2 },
];

const game = (over: Partial<Game> = {}) =>
  ({
    id: "g1",
    name: "Test Roto",
    url: "abc",
    type: "rotisserie",
    round: 1,
    roundCount: 3,
    pause: null,
    ...over,
  }) as Game;

const me = (id = "p0", cards: GameCardFull[] = []) =>
  ({
    id,
    name: seats.find((s) => s.id === id)?.name,
    pick: 1,
    cards,
    basics: { main: { ...lands }, side: { ...lands } },
  }) as unknown as Omit<PlayerFull, "timer">;

const pool = () => [
  poolCard(
    "a",
    "Lightning Bolt",
    {},
    { text: "Deals 3 damage to any target." },
  ),
  poolCard(
    "b",
    "Counterspell",
    {},
    { type: "Instant", text: "Counter target spell.", colors: ["U"] },
  ),
  poolCard(
    "c",
    "Grizzly Bears",
    {},
    { type: "Creature — Bear", text: "", types: ["Creature"] },
  ),
];

type Over = Partial<Parameters<typeof RotoBody>[0]>;
function setup(over: Over = {}) {
  const props = {
    game: game(),
    player: me(),
    players: seats,
    packs: [{ index: 0, cards: pool() }] as any,
    picks: [],
    clock: null,
    queue: [],
    setQueue: jest.fn(),
    loadingPack: false,
    pickCard: jest.fn(),
    swapCard: jest.fn(),
    notify: jest.fn(),
    ...over,
  } as Parameters<typeof RotoBody>[0];
  return { props, ...render(<RotoBody {...props} />) };
}

const pickButton = () =>
  screen.getByRole("button", { name: /pick card|not your turn/i });

describe("RotoBody", () => {
  it("shows the tabs for pool, board and my deck", () => {
    setup();
    const tabs = [...document.querySelectorAll(".tab")].map((el) =>
      el.textContent?.toLowerCase(),
    );
    ["pool", "board", "main", "side"].forEach((tab) =>
      expect(tabs.some((text) => text?.startsWith(tab))).toBe(true),
    );
  });

  describe("before the draft starts", () => {
    it("says it is waiting and does not allow picking", () => {
      setup({ game: game({ round: 0 }) });
      expect(screen.getByRole("status")).toHaveTextContent(
        /waiting for the draft to start/i,
      );
      expect(pickButton()).toBeDisabled();
    });
    it("still lets players browse the pool", () => {
      setup({ game: game({ round: 0 }) });
      expect(screen.getByText("Lightning Bolt")).toBeInTheDocument();
      expect(screen.getByText("Grizzly Bears")).toBeInTheDocument();
    });
    it("shows the host's start button when provided", () => {
      const start = jest.fn();
      setup({ game: game({ round: 0 }), clickRoundBtn: start });
      fireEvent.click(screen.getByRole("button", { name: /start game/i }));
      expect(start).toHaveBeenCalledTimes(1);
    });
  });

  describe("when it is my turn", () => {
    it("announces it and picks the selected card", () => {
      const { props } = setup();
      expect(screen.getByRole("status")).toHaveTextContent(
        "You're on the clock!",
      );
      expect(pickButton()).toBeDisabled(); // nothing selected yet

      fireEvent.click(screen.getByText("Counterspell"));
      expect(pickButton()).toBeEnabled();
      fireEvent.click(pickButton());
      expect(props.pickCard).toHaveBeenCalledWith("b");
      expect(pickButton()).toBeDisabled(); // selection cleared
    });
    it("toasts when the turn arrives", () => {
      const { props } = setup();
      expect(props.notify).toHaveBeenCalledWith(
        expect.objectContaining({ message: "You're on the clock!" }),
      );
    });
    it("does not allow picking while paused", () => {
      setup({ game: game({ pause: Date.now() }) });
      fireEvent.click(screen.getByText("Counterspell"));
      expect(pickButton()).toBeDisabled();
    });
    it("does not allow picking while a pick is in flight", () => {
      setup({ loadingPack: true });
      fireEvent.click(screen.getByText("Counterspell"));
      expect(pickButton()).toBeDisabled();
    });
  });

  describe("when it is someone else's turn", () => {
    const other = () => setup({ player: me("p1"), players: seats });

    it("names who is on the clock and disables picking", () => {
      other();
      expect(screen.getByRole("status")).toHaveTextContent(
        "Ann is on the clock",
      );
      expect(screen.getByRole("status")).toHaveTextContent("You're up next");
      fireEvent.click(screen.getByText("Counterspell"));
      expect(pickButton()).toBeDisabled();
      expect(pickButton()).toHaveTextContent(/not your turn/i);
    });
  });

  describe("the pool", () => {
    it("filters by name, type and text", () => {
      setup();
      const search = screen.getByLabelText("Search the pool");

      fireEvent.change(search, { target: { value: "bear" } });
      expect(screen.getByText("Grizzly Bears")).toBeInTheDocument();
      expect(screen.queryByText("Lightning Bolt")).not.toBeInTheDocument();

      fireEvent.change(search, { target: { value: "counter target" } });
      expect(screen.getByText("Counterspell")).toBeInTheDocument();
      expect(screen.queryByText("Grizzly Bears")).not.toBeInTheDocument();

      fireEvent.change(search, { target: { value: "zzzz" } });
      expect(screen.getByText("No cards match.")).toBeInTheDocument();
    });

    it("greys out taken cards, names the owner, and can hide them", () => {
      const taken = [
        poolCard("a", "Lightning Bolt", { playerId: "p1" }),
        poolCard("b", "Counterspell"),
      ];
      setup({
        packs: [{ index: 0, cards: taken }] as any,
        picks: [{ cardId: "a", playerId: "p1", n: 2 }],
      });
      expect(screen.getByText("Bob")).toBeInTheDocument(); // taken-by badge
      expect(screen.getByText(/1 of 2 left/)).toBeInTheDocument();

      // Taken cards can't be selected
      fireEvent.click(screen.getByText("Lightning Bolt"));
      expect(pickButton()).toBeDisabled();

      fireEvent.click(screen.getByLabelText("Hide taken"));
      expect(screen.queryByText("Lightning Bolt")).not.toBeInTheDocument();
      expect(screen.getByText("Counterspell")).toBeInTheDocument();
    });

    it("drops the selection if someone else takes that card", () => {
      const { rerender, props } = setup();
      fireEvent.click(screen.getByText("Counterspell"));
      expect(pickButton()).toBeEnabled();

      const claimed = [
        pool()[0],
        poolCard("b", "Counterspell", { playerId: "p2" }),
        pool()[2],
      ];
      rerender(
        <RotoBody {...props} packs={[{ index: 0, cards: claimed }] as any} />,
      );
      expect(pickButton()).toBeDisabled();
    });

    it("pages a big pool instead of rendering every card at once", () => {
      const big = [...Array(75)].map((_, i) =>
        poolCard(`x${i}`, `Card Number ${i}`),
      );
      setup({ packs: [{ index: 0, cards: big }] as any });
      expect(screen.getAllByText(/^Card Number/)).toHaveLength(60);
      fireEvent.click(
        screen.getByRole("button", { name: /show more \(15 left\)/i }),
      );
      expect(screen.getAllByText(/^Card Number/)).toHaveLength(75);
      expect(
        screen.queryByRole("button", { name: /show more/i }),
      ).not.toBeInTheDocument();
    });
  });

  describe("the board", () => {
    const withPicks = () =>
      setup({
        game: game(),
        packs: [
          {
            index: 0,
            cards: [
              poolCard("a", "Lightning Bolt", { playerId: "p0" }),
              poolCard("b", "Counterspell", { playerId: "p1" }),
              poolCard("c", "Grizzly Bears"),
            ],
          },
        ] as any,
        players: [{ ...seats[0], pick: 2 }, { ...seats[1], pick: 2 }, seats[2]],
        picks: [
          { cardId: "a", playerId: "p0", n: 1 },
          { cardId: "b", playerId: "p1", n: 2 },
        ],
      });

    it("lays out every seat and round with picks in their cells", () => {
      withPicks();
      fireEvent.click(screen.getByText("Board", { selector: ".tab span" }));
      const table = screen.getByRole("table");
      ["Ann (you)", "Bob", "Cat"].forEach((name) =>
        expect(
          within(table).getByText(new RegExp(name.replace(/[()]/g, "\\$&"))),
        ).toBeInTheDocument(),
      );
      expect(within(table).getByText("Lightning Bolt")).toBeInTheDocument();
      expect(within(table).getByText("Counterspell")).toBeInTheDocument();
      expect(within(table).getAllByText(/^R[123] [→←]$/)).toHaveLength(3);
      expect(within(table).getByText("R2 ←")).toBeInTheDocument(); // snake
      expect(within(table).getByText("On the clock")).toBeInTheDocument(); // pick 3: Cat
    });

    it("shows a player's picks when their column is clicked", () => {
      withPicks();
      fireEvent.click(screen.getByText("Board", { selector: ".tab span" }));
      fireEvent.click(within(screen.getByRole("table")).getByText("Bob"));
      expect(screen.getByText("Bob's picks (1)")).toBeInTheDocument();
    });
  });

  it("shows my own cards on the Main tab", () => {
    const mine = poolCard("a", "Lightning Bolt", { playerId: "p0" });
    setup({ player: me("p0", [mine]) });
    fireEvent.click(screen.getByText("Main", { selector: ".tab span" }));
    expect(screen.getByText("Lightning Bolt")).toBeInTheDocument();
  });

  it("says the draft is complete at the end", () => {
    setup({
      game: game({ round: 4 }),
      players: seats.map((s) => ({ ...s, pick: 4 })),
    });
    expect(screen.getByRole("status")).toHaveTextContent(/draft complete/i);
    expect(pickButton()).toBeDisabled();
  });
});

describe("RotoBody: queue", () => {
  const openQueue = () =>
    fireEvent.click(screen.getByText("Queue", { selector: ".tab span" }));
  const pickRow = (name: string) =>
    screen.getByText(name).closest("div") as HTMLElement;

  describe("from the pool", () => {
    it("needs a selected card", () => {
      setup();
      expect(
        screen.getByRole("button", { name: /add to queue/i }),
      ).toBeDisabled();
      expect(screen.getByLabelText(/backup for a queued pick/i)).toBeDisabled();
    });

    it("adds the selected card as a new pick", () => {
      const { props } = setup();
      fireEvent.click(screen.getByText("Counterspell"));
      fireEvent.click(screen.getByRole("button", { name: /add to queue/i }));
      expect(props.setQueue).toHaveBeenCalledWith([{ card: "b", backups: [] }]);
    });

    it("works when it is not my turn", () => {
      const { props } = setup({ player: me("p2") });
      fireEvent.click(screen.getByText("Counterspell"));
      fireEvent.click(screen.getByRole("button", { name: /add to queue/i }));
      expect(props.setQueue).toHaveBeenCalledTimes(1);
    });

    it("won't queue a card that is already a pick", () => {
      const { props } = setup({ queue: [{ card: "b", backups: [] }] });
      fireEvent.click(screen.getByText("Counterspell"));
      fireEvent.click(screen.getByRole("button", { name: /add to queue/i }));
      expect(props.setQueue).not.toHaveBeenCalled();
      expect(props.notify).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringMatching(/already in your queue/i),
        }),
      );
    });

    it("adds the selected card as a backup for a chosen pick", () => {
      const { props } = setup({
        queue: [
          { card: "a", backups: [] },
          { card: "c", backups: [] },
        ],
      });
      fireEvent.click(screen.getByText("Counterspell"));
      const select = screen.getByLabelText(/backup for a queued pick/i);
      expect(within(select).getByText("1. Lightning Bolt")).toBeInTheDocument();
      expect(within(select).getByText("2. Grizzly Bears")).toBeInTheDocument();

      fireEvent.change(select, { target: { value: "1" } });
      expect(props.setQueue).toHaveBeenCalledWith([
        { card: "a", backups: [] },
        { card: "c", backups: ["b"] },
      ]);
    });
  });

  describe("the queue tab", () => {
    const queue = [
      { card: "a", backups: ["b"] },
      { card: "c", backups: [] },
    ];

    it("lists picks with their backups and a count badge", () => {
      setup({ queue });
      const badges = [...document.querySelectorAll(".tab .badge")].map(
        (el) => el.textContent,
      );
      expect(badges).toContain("2"); // two queued picks
      openQueue();
      expect(screen.getByText("Lightning Bolt")).toBeInTheDocument();
      expect(screen.getByText("Counterspell")).toBeInTheDocument();
      expect(screen.getByText("Grizzly Bears")).toBeInTheDocument();
      expect(screen.getAllByText("↳")).toHaveLength(1);
    });

    it("explains an empty queue", () => {
      setup();
      openQueue();
      expect(screen.getByText(/your queue is empty/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /clear all/i })).toBeDisabled();
    });

    it("strikes through taken cards and says who took them", () => {
      const cards = [
        poolCard("a", "Lightning Bolt", { playerId: "p1" }),
        poolCard("b", "Counterspell"),
        poolCard("c", "Grizzly Bears"),
      ];
      setup({ queue, packs: [{ index: 0, cards }] as any });
      openQueue();
      expect(screen.getByText("Taken by Bob")).toBeInTheDocument();
      expect(screen.getByText("Lightning Bolt")).toHaveClass("line-through");
      expect(screen.getByText("Counterspell")).not.toHaveClass("line-through");
    });

    it("removes a pick, promoting its backup", () => {
      const { props } = setup({ queue });
      openQueue();
      fireEvent.click(
        within(
          pickRow("Lightning Bolt").parentElement as HTMLElement,
        ).getAllByRole("button", { name: "Remove pick" })[0],
      );
      expect(props.setQueue).toHaveBeenCalledWith([
        { card: "b", backups: [] },
        { card: "c", backups: [] },
      ]);
    });

    it("reorders picks and backups", () => {
      const { props } = setup({ queue });
      openQueue();
      const ups = screen.getAllByRole("button", { name: "Move pick up" });
      expect(ups[0]).toBeDisabled(); // first pick can't go up
      fireEvent.click(ups[1]);
      expect(props.setQueue).toHaveBeenLastCalledWith([queue[1], queue[0]]);

      fireEvent.click(screen.getByRole("button", { name: "Move backup up" }));
      expect(props.setQueue).toHaveBeenLastCalledWith([
        { card: "b", backups: ["a"] },
        queue[1],
      ]);
    });

    it("clears taken cards", () => {
      const cards = [
        poolCard("a", "Lightning Bolt", { playerId: "p1" }),
        poolCard("b", "Counterspell"),
        poolCard("c", "Grizzly Bears"),
      ];
      const { props } = setup({ queue, packs: [{ index: 0, cards }] as any });
      openQueue();
      fireEvent.click(screen.getByRole("button", { name: /clear taken/i }));
      expect(props.setQueue).toHaveBeenCalledWith([
        { card: "b", backups: [] },
        { card: "c", backups: [] },
      ]);
    });

    it("has nothing to clear when nothing was taken", () => {
      setup({ queue });
      openQueue();
      expect(
        screen.getByRole("button", { name: /clear taken/i }),
      ).toBeDisabled();
    });

    it("picks the first available queued card when I'm on the clock", () => {
      const cards = [
        poolCard("a", "Lightning Bolt", { playerId: "p1" }), // taken -> falls back to backup b
        poolCard("b", "Counterspell"),
        poolCard("c", "Grizzly Bears"),
      ];
      const { props } = setup({ queue, packs: [{ index: 0, cards }] as any });
      openQueue();
      const button = screen.getByRole("button", { name: /pick counterspell/i });
      expect(button).toBeEnabled();
      fireEvent.click(button);
      expect(props.pickCard).toHaveBeenCalledWith("b");
    });

    it("can't pick from the queue out of turn", () => {
      setup({ queue, player: me("p2") });
      openQueue();
      expect(
        screen.getByRole("button", { name: /pick lightning bolt/i }),
      ).toBeDisabled();
    });

    it("has nothing to pick once every queued card is gone", () => {
      const cards = [
        poolCard("a", "Lightning Bolt", { playerId: "p1" }),
        poolCard("b", "Counterspell", { playerId: "p1" }),
        poolCard("c", "Grizzly Bears", { playerId: "p2" }),
      ];
      setup({ queue, packs: [{ index: 0, cards }] as any });
      openQueue();
      expect(
        screen.getByRole("button", { name: /pick from queue/i }),
      ).toBeDisabled();
    });
  });
});
