import "@testing-library/jest-dom";
import { render, screen, fireEvent, within } from "@testing-library/react";
import RotoViewer from "components/game/RotoBody/RotoViewer";
import WatchBody from "components/game/WatchBody/WatchBody";
import useWatchController from "components/game/WatchBody/watch.controller";
import type { BasicPlayer, Game, GameCardFull } from "types/game";

jest.mock("components/game/WatchBody/watch.controller", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("components/game/PackViewer/PackViewer", () => ({
  __esModule: true,
  default: () => <div>BOOSTER_PACK_VIEWER</div>,
}));
jest.mock("components/game/GameLog/GameLog", () => ({
  __esModule: true,
  default: () => <div>GAME_LOG</div>,
}));
jest.mock("components/game/GameLog/LogToolbar/LogToolbar", () => ({
  __esModule: true,
  default: () => <div />,
}));

const card = (id: string, name: string, playerId: string | null = null) =>
  ({
    id,
    foil: false,
    board: "main",
    playerId,
    gameId: "g1",
    packIdx: 0,
    cardId: `c-${id}`,
    card: {
      uuid: `c-${id}`,
      name,
      type: "Instant",
      text: "",
      manaCost: "{R}",
      colors: ["R"],
      types: ["Instant"],
      rarity: "common",
      manaValue: 1,
      layout: "normal",
      img: null,
      otherFaces: [],
    },
  }) as unknown as GameCardFull;

const seats: BasicPlayer[] = [
  { id: "p0", name: "Ann", sessionId: "s0", pick: 2, index: 0, autopick: false },
  { id: "p1", name: "Bob", sessionId: "s1", pick: 1, index: 1, autopick: false },
];
const game = (type: string | null = "rotisserie") =>
  ({
    id: "g1",
    name: "Roto",
    url: "abc",
    type,
    round: 1,
    roundCount: 3,
    pause: null,
  }) as Game;

const packs = [
  {
    index: 0,
    cards: [card("a", "Lightning Bolt", "p0"), card("b", "Counterspell")],
  },
] as any;
const picks = [{ cardId: "a", playerId: "p0", n: 1 }];
const options = { width: "", showArt: true, sort: undefined };

describe("RotoViewer (spectators)", () => {
  const renderViewer = () =>
    render(
      <RotoViewer
        game={game()}
        players={seats}
        packs={packs}
        picks={picks}
        clock={null}
        cardOptions={options}
      />,
    );

  it("opens on the draft board with every pick", () => {
    renderViewer();
    const board = screen.getByRole("table");
    expect(within(board).getByText("Lightning Bolt")).toBeInTheDocument();
    expect(within(board).getByText("Ann")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Bob is on the clock");
  });

  it("can browse the pool, but has no way to pick or queue", () => {
    renderViewer();
    fireEvent.click(screen.getByText("Pool", { selector: ".tab span" }));
    expect(screen.getByText("Counterspell")).toBeInTheDocument();
    expect(screen.getByText("Ann #1")).toBeInTheDocument(); // who took Lightning Bolt, and when
    expect(
      screen.queryByRole("button", { name: /pick card|not your turn/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /add to queue/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/backup for a queued pick/i),
    ).not.toBeInTheDocument();

    // selecting does nothing
    fireEvent.click(screen.getByText("Counterspell"));
    expect(
      screen.queryByRole("button", { name: /pick card/i }),
    ).not.toBeInTheDocument();
  });

  it("has no autopick switch (spectators have no seat)", () => {
    renderViewer();
    expect(
      screen.queryByRole("checkbox", { name: "Autopick" }),
    ).not.toBeInTheDocument();
  });

  it("can still search the pool", () => {
    renderViewer();
    fireEvent.click(screen.getByText("Pool", { selector: ".tab span" }));
    fireEvent.change(screen.getByLabelText("Search the pool"), {
      target: { value: "counter" },
    });
    expect(screen.getByText("Counterspell")).toBeInTheDocument();
    expect(screen.queryByText("Lightning Bolt")).not.toBeInTheDocument();
  });
});

describe("WatchBody: which cards view it uses", () => {
  const controller = (over = {}) => ({
    pickInfo: undefined,
    packViewData: {},
    hideTabs: [],
    watchDisabled: false,
    authed: true,
    message: "",
    login: jest.fn(),
    logout: jest.fn(),
    selectedTab: "cards",
    selectTab: jest.fn(),
    cardOptions: options,
    setCardOptions: jest.fn(),
    ...over,
  });

  const renderWatch = (g: Game) => {
    (useWatchController as jest.Mock).mockReturnValue(controller());
    render(
      <WatchBody
        game={g}
        players={seats}
        packs={packs}
        picks={picks}
        clock={null}
        newToast={jest.fn()}
        onPackView={jest.fn()}
        gameLog={{} as any}
        socket={{} as any}
        newError={jest.fn()}
      />,
    );
  };

  it("shows the roto draft board for a rotisserie game", () => {
    renderWatch(game("rotisserie"));
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.queryByText("BOOSTER_PACK_VIEWER")).not.toBeInTheDocument();
  });

  it("still shows the pack viewer for booster and cube games", () => {
    renderWatch(game("booster"));
    expect(screen.getByText("BOOSTER_PACK_VIEWER")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("treats older games (no type) as booster/cube", () => {
    renderWatch(game(null));
    expect(screen.getByText("BOOSTER_PACK_VIEWER")).toBeInTheDocument();
  });
});
