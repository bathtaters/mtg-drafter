import "@testing-library/jest-dom";
import { render, screen, fireEvent, within, act } from "@testing-library/react";
import HostModal from "components/game/HostModal/HostModal";
import GameHeader from "components/game/GameHeader/GameHeader";
import PlayerSidebar from "components/game/PlayerSidebar/PlayerSidebar";
import { roundCounter } from "assets/strings";
import { GameStatus, type BasicPlayer, type Game } from "types/game";

const seats: BasicPlayer[] = [
  { id: "p0", name: "Ann", sessionId: "s0", pick: 1, index: 0, autopick: false },
  { id: "p1", name: "Bob", sessionId: "s1", pick: 1, index: 1, autopick: false },
  { id: "p2", name: "Cat", sessionId: "s2", pick: 1, index: 2, autopick: false },
];

const game = (over: Partial<Game> = {}) =>
  ({
    id: "g1",
    name: "Test Roto",
    url: "abc",
    type: "rotisserie",
    round: 0,
    roundCount: 3,
    pause: null,
    timerBase: 1,
    hostId: "s0",
    watchKey: null,
    watchers: [],
    banned: [],
    ...over,
  }) as Game;

/** Players after `made` snake picks (3 seats) */
const playersAfter = (made: number): BasicPlayer[] =>
  seats.map((p, seat) => ({
    ...p,
    pick:
      1 +
      [...Array(made)].filter((_, n) => {
        const round = Math.floor(n / 3) + 1;
        const pos = n % 3;
        return (round % 2 === 1 ? pos : 2 - pos) === seat;
      }).length,
  }));

describe("HostModal: rotisserie tools", () => {
  const tools = () => ({
    setOrder: jest.fn(),
    setAutopick: jest.fn(),
    shuffleOrder: jest.fn(),
    forcePick: jest.fn(),
  });
  const renderModal = (
    g: Game,
    players: BasicPlayer[],
    rotoTools = tools(),
  ) => {
    render(
      <HostModal
        isOpen={true}
        setOpen={jest.fn()}
        game={g}
        players={players}
        setOptions={jest.fn()}
        pauseGame={jest.fn()}
        renamePlayer={jest.fn()}
        setStatus={jest.fn()}
        setWatchPw={jest.fn()}
        dropWatcher={jest.fn()}
        banSession={jest.fn()}
        rotoTools={rotoTools}
        notify={jest.fn()}
      />,
    );
    return rotoTools;
  };

  describe("before the draft starts", () => {
    it("lists the seat order and moves players up and down", () => {
      const t = renderModal(game(), seats);
      expect(screen.getByText(/seat order/i)).toBeInTheDocument();
      expect(screen.getByLabelText("Move Ann up")).toBeDisabled();
      expect(screen.getByLabelText("Move Cat down")).toBeDisabled();

      fireEvent.click(screen.getByLabelText("Move Ann down"));
      expect(t.setOrder).toHaveBeenCalledWith(["p1", "p0", "p2"]);

      fireEvent.click(screen.getByLabelText("Move Cat up"));
      expect(t.setOrder).toHaveBeenLastCalledWith(["p0", "p2", "p1"]);
    });

    it("can shuffle the seats", () => {
      const t = renderModal(game(), seats);
      fireEvent.click(
        screen.getByRole("button", { name: "Shuffle", hidden: true }),
      );
      expect(t.shuffleOrder).toHaveBeenCalledTimes(1);
    });

    it("has nothing to force yet", () => {
      renderModal(game(), seats);
      expect(
        screen.queryByRole("button", { name: /force pick/i, hidden: true }),
      ).not.toBeInTheDocument();
    });

    it("labels the pick timer in seconds/minutes, not booster presets", () => {
      renderModal(game({ timerBase: 3 }), seats);
      expect(screen.getByText("2m")).toBeInTheDocument();
      expect(screen.queryByText("Chill")).not.toBeInTheDocument();
    });
  });

  describe("during the draft", () => {
    it("can force the pick of whoever is on the clock, after a confirming click", () => {
      const t = renderModal(game({ round: 1 }), playersAfter(1)); // Bob's turn
      fireEvent.click(
        screen.getByRole("button", {
          name: "Force pick for Bob",
          hidden: true,
        }),
      );
      expect(t.forcePick).not.toHaveBeenCalled(); // one click only arms it
      fireEvent.click(
        screen.getByRole("button", {
          name: "Click again to pick for Bob",
          hidden: true,
        }),
      );
      expect(t.forcePick).toHaveBeenCalledTimes(1);
      expect(
        screen.getByRole("button", {
          name: "Force pick for Bob",
          hidden: true,
        }),
      ).toBeInTheDocument(); // re-armed
    });
    it("forgets the confirmation after a few seconds", () => {
      jest.useFakeTimers();
      try {
        const t = renderModal(game({ round: 1 }), playersAfter(1));
        fireEvent.click(
          screen.getByRole("button", {
            name: "Force pick for Bob",
            hidden: true,
          }),
        );
        act(() => {
          jest.advanceTimersByTime(5000);
        });
        fireEvent.click(
          screen.getByRole("button", {
            name: "Force pick for Bob",
            hidden: true,
          }),
        );
        expect(t.forcePick).not.toHaveBeenCalled();
      } finally {
        jest.useRealTimers();
      }
    });
    it("no longer lets the seat order change", () => {
      renderModal(game({ round: 1 }), playersAfter(1));
      expect(screen.queryByText(/seat order/i)).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Shuffle", hidden: true }),
      ).not.toBeInTheDocument();
    });
  });

  it("offers neither once the draft is over", () => {
    renderModal(game({ round: 4 }), playersAfter(9));
    expect(
      screen.queryByRole("button", { name: /force pick/i, hidden: true }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/seat order/i)).not.toBeInTheDocument();
  });

  it("leaves booster games alone", () => {
    renderModal(game({ type: "booster" as any, timerBase: 3 }), seats);
    expect(screen.queryByText(/seat order/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /force pick/i, hidden: true }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Chill")).toBeInTheDocument(); // the booster timer scale
  });
});

describe("round counter text", () => {
  it("says Round for rotisserie and Pack for booster/cube", () => {
    expect(
      roundCounter(GameStatus.active, game({ round: 2, roundCount: 45 })),
    ).toBe("Round 2 of 45");
    expect(
      roundCounter(
        GameStatus.active,
        game({ type: "booster" as any, round: 2, roundCount: 3 }),
      ),
    ).toBe("Pack 2 of 3");
    expect(
      roundCounter(
        GameStatus.active,
        game({ type: null, round: 1, roundCount: 3 }),
      ),
    ).toBe("Pack 1 of 3");
  });
  it("keeps the other states", () => {
    expect(roundCounter(GameStatus.start, game())).toBe("Starting Soon");
    expect(roundCounter(GameStatus.end, game({ round: 4 }))).toBe("Finished");
  });
});

describe("GameHeader: rotisserie", () => {
  const renderHeader = (made: number, playerIdx: number) => {
    const players = playersAfter(made);
    return render(
      <GameHeader
        game={game({ round: 1 })}
        players={players}
        playerIdx={playerIdx}
        isHost={true}
        holding={[1, 0, 0]}
        packSize={0}
        isConnected={true}
        notify={jest.fn()}
        renamePlayer={jest.fn()}
      />,
    );
  };

  it("shows who is on the clock and who is up next, with no pass arrows", () => {
    renderHeader(0, 2); // Cat's view; Ann on the clock, Bob next
    expect(screen.getByText("Ann")).toBeInTheDocument();
    expect(screen.getByText("Bob")).toBeInTheDocument();
    expect(screen.getByText("⏱")).toBeInTheDocument();
    expect(screen.getByText("⏭")).toBeInTheDocument();
    expect(screen.queryByText("→")).not.toBeInTheDocument();
    expect(screen.queryByText("←")).not.toBeInTheDocument();
  });

  it("doesn't repeat me when I'm the one on the clock", () => {
    renderHeader(0, 0); // Ann's view; Ann on the clock
    expect(screen.queryByText("⏱")).not.toBeInTheDocument();
    expect(screen.getByText("⏭")).toBeInTheDocument(); // Bob is next
  });

  it("never shows a 'Bye' badge, whatever the player count", () => {
    renderHeader(0, 2); // 3 players: seat 2 has no "opposite", so booster calls it a bye
    expect(screen.queryByText("Bye")).not.toBeInTheDocument();
  });

  it("doesn't show the same player on the clock and up next at a snake turn", () => {
    renderHeader(2, 0); // Cat picks now and again right after (3 seats)
    expect(screen.getByText("⏱")).toBeInTheDocument();
    expect(screen.getAllByText("Cat")).toHaveLength(1);
    expect(screen.queryByText("⏭")).not.toBeInTheDocument();
  });

  it("shows the round as 'Round'", () => {
    renderHeader(0, 0);
    expect(screen.getByText("Round 1 of 3")).toBeInTheDocument();
  });
});

describe("PlayerSidebar: rotisserie", () => {
  const renderSidebar = (made: number) =>
    render(
      <PlayerSidebar
        game={game({ round: 1 })}
        players={playersAfter(made)}
        playerIdx={0}
        forceShow={true}
        holding={[0, 1, 0]}
        packSize={0}
        isOpen={true}
      >
        <div />
      </PlayerSidebar>,
    );
  const card = (name: string) =>
    screen.getByText(name).closest(".stats") as HTMLElement;

  it("is titled Draft Order and rings only the player on the clock", () => {
    renderSidebar(1); // Bob on the clock
    expect(screen.getByText("Draft Order")).toBeInTheDocument();
    expect(card("Bob")).toHaveClass("ring-2");
    expect(card("Ann")).not.toHaveClass("ring-2");
    expect(card("Cat")).not.toHaveClass("ring-2");
  });

  it("moves the ring along the snake", () => {
    renderSidebar(3); // Cat has the back-to-back pick
    expect(card("Cat")).toHaveClass("ring-2");
    expect(within(card("Cat")).queryByText("1")).not.toBeInTheDocument(); // no pack stats
  });
});

describe("HostModal: autopick controls", () => {
  const BOT_SESSION = "___BOT___";
  const render_ = (players: BasicPlayer[], round = 0) => {
    const rotoTools = {
      setOrder: jest.fn(),
      setAutopick: jest.fn(),
      shuffleOrder: jest.fn(),
      forcePick: jest.fn(),
    };
    render(
      <HostModal
        isOpen={true}
        setOpen={jest.fn()}
        game={game({ round })}
        players={players}
        setOptions={jest.fn()}
        pauseGame={jest.fn()}
        renamePlayer={jest.fn()}
        setStatus={jest.fn()}
        setWatchPw={jest.fn()}
        dropWatcher={jest.fn()}
        banSession={jest.fn()}
        rotoTools={rotoTools}
        notify={jest.fn()}
      />,
    );
    return rotoTools;
  };
  const sw = (name: string) =>
    screen.getByLabelText(`Autopick for ${name}`) as HTMLInputElement;

  it("has a switch for every seated player, reflecting their current state", () => {
    render_(seats.map((p) => ({ ...p, autopick: p.id === "p1" })));
    expect(sw("Ann")).not.toBeChecked();
    expect(sw("Bob")).toBeChecked();
    expect(sw("Cat")).not.toBeChecked();
  });

  it("lets the host switch anyone's autopick, marked as a host action", () => {
    const t = render_(seats);
    fireEvent.click(sw("Cat"));
    expect(t.setAutopick).toHaveBeenCalledWith("p2", true, true);
  });

  it("can switch it off again", () => {
    const t = render_(seats.map((p) => ({ ...p, autopick: true })));
    fireEvent.click(sw("Ann"));
    expect(t.setAutopick).toHaveBeenCalledWith("p0", false, true);
  });

  it("works during the draft as well as before it", () => {
    const t = render_(seats, 1);
    fireEvent.click(sw("Bob"));
    expect(t.setAutopick).toHaveBeenCalledTimes(1);
  });

  it("doesn't offer a switch for bots or empty seats", () => {
    render_([
      seats[0],
      { ...seats[1], sessionId: BOT_SESSION },
      { ...seats[2], sessionId: null },
    ]);
    expect(sw("Ann")).toBeInTheDocument();
    expect(screen.queryByLabelText("Autopick for Bob")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Autopick for Cat")).not.toBeInTheDocument();
    expect(screen.getByText("always (bot)")).toBeInTheDocument();
    expect(screen.getByText("empty seat")).toBeInTheDocument();
  });

  it("isn't shown for booster games", () => {
    render(
      <HostModal
        isOpen={true}
        setOpen={jest.fn()}
        game={game({ type: "booster" as any })}
        players={seats}
        setOptions={jest.fn()}
        pauseGame={jest.fn()}
        renamePlayer={jest.fn()}
        setStatus={jest.fn()}
        setWatchPw={jest.fn()}
        dropWatcher={jest.fn()}
        banSession={jest.fn()}
        rotoTools={{
          setOrder: jest.fn(),
          setAutopick: jest.fn(),
          shuffleOrder: jest.fn(),
          forcePick: jest.fn(),
        }}
        notify={jest.fn()}
      />,
    );
    expect(screen.queryByLabelText(/Autopick for/)).not.toBeInTheDocument();
  });
});
