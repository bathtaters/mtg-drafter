import type { GameOptions } from "types/setup";
import { act, renderHook } from "@testing-library/react";

jest.mock("components/base/libs/fetch", () => ({ post: jest.fn() }));
jest.mock("next/router", () => ({
  useRouter: () => ({ push: jest.fn(async () => true) }),
}));

import { post } from "components/base/libs/fetch";
import useCreateGame from "components/setup/services/createGame.controller";

const options = { type: "Booster", packList: ["KLD:draft"] } as GameOptions;

beforeEach(() => jest.clearAllMocks());

describe("useCreateGame", () => {
  it("shows the server's error message", async () => {
    (post as jest.Mock).mockResolvedValue({
      status: 400,
      data: { message: "KLD sheet not found" },
    });
    const { result } = renderHook(() => useCreateGame());

    await act(() => result.current.createGame(options, null));

    expect(result.current.error).toBe(
      "Error creating game: KLD sheet not found",
    );
    expect(result.current.loading).toBe(false);
  });

  it("shows a response that couldn't be read", async () => {
    (post as jest.Mock).mockResolvedValue({
      status: 502,
      error: "SyntaxError: Unexpected token '<'",
    });
    const { result } = renderHook(() => useCreateGame());

    await act(() => result.current.createGame(options, null));

    expect(result.current.error).toBe(
      "Error creating game: SyntaxError: Unexpected token '<'",
    );
  });
});
