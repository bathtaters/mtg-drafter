import { renderHook, waitFor } from "@testing-library/react";
import type { BasicPlayer, Game } from "types/game";

jest.mock("components/base/libs/fetch", () => ({
  paginatedFetcher: jest.fn(async () => [
    { cardId: "c1", playerId: "p1", data: "1:1" },
  ]),
}));

import { paginatedFetcher } from "components/base/libs/fetch";
import { usePickInfo } from "components/game/PackViewer/packViewer.controller";

const game = { url: "abc", round: 1 } as Partial<Game>;
const players = [
  { id: "p1", name: "Ann", pick: 2, autopick: false },
  { id: "p2", name: "Bob", pick: 1, autopick: false },
] as BasicPlayer[];

type Props = { game: Partial<Game>; players: BasicPlayer[]; skip?: boolean };
const setup = (initialProps: Props) =>
  renderHook((p: Props) => usePickInfo(p.game, p.players, p.skip), {
    initialProps,
  });
const fetches = () => (paginatedFetcher as jest.Mock).mock.calls.length;

beforeEach(() => jest.clearAllMocks());

describe("usePickInfo", () => {
  it("fetches the pick order and names the pickers", async () => {
    const r = setup({ game, players });
    await waitFor(() =>
      expect(r.result.current.data).toEqual({
        c1: { name: "Ann", pack: 1, pick: 1 },
      }),
    );
    expect(fetches()).toBe(1);
  });

  it("shows a rename without fetching again", async () => {
    const r = setup({ game, players });
    await waitFor(() => expect(r.result.current.data).toBeDefined());

    r.rerender({
      game,
      players: [{ ...players[0], name: "Annie" }, players[1]],
    });
    expect(r.result.current.data?.c1.name).toBe("Annie");
    expect(fetches()).toBe(1);
  });

  it("doesn't fetch again for other player changes (e.g. autopick)", async () => {
    const r = setup({ game, players });
    await waitFor(() => expect(r.result.current.data).toBeDefined());

    r.rerender({
      game,
      players: [players[0], { ...players[1], autopick: true }],
    });
    expect(fetches()).toBe(1);
  });

  it("fetches again when a pick is made or a round starts", async () => {
    const r = setup({ game, players });
    await waitFor(() => expect(fetches()).toBe(1));

    r.rerender({ game, players: [players[0], { ...players[1], pick: 2 }] });
    await waitFor(() => expect(fetches()).toBe(2));

    // (Pick counters start over each round)
    r.rerender({
      game: { ...game, round: 2 },
      players: players.map((p) => ({ ...p, pick: 1 })),
    });
    await waitFor(() => expect(fetches()).toBe(3));
  });

  it("doesn't fetch while skipped", async () => {
    setup({ game, players, skip: true });
    await new Promise((res) => setTimeout(res, 0));
    expect(fetches()).toBe(0);
  });

  it("ignores undone picks", async () => {
    (paginatedFetcher as jest.Mock).mockResolvedValueOnce([
      { cardId: "c1", playerId: "p1", data: "1:1" },
      { cardId: "c1", playerId: "p1", data: "1:-1" },
      { cardId: "c1", playerId: "p2", data: "1:2" },
    ]);
    const r = setup({ game, players });
    await waitFor(() =>
      expect(r.result.current.data).toEqual({
        c1: { name: "Bob", pack: 1, pick: 2 },
      }),
    );
  });
});
