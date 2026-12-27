import { act, renderHook } from "@testing-library/react";

jest.mock("components/base/libs/fetch", () => ({ upload: jest.fn() }));

import { upload } from "components/base/libs/fetch";
import useCubeFile from "components/setup/services/cubeFile.controller";

const cubeFile = new File(["Lightning Bolt"], "cube.txt", {
  type: "text/plain",
});

beforeEach(() => jest.clearAllMocks());

describe("useCubeFile", () => {
  it("stores the checked list and stops loading", async () => {
    const data = { accepted: ["u-bolt"], rejected: [] };
    (upload as jest.Mock).mockResolvedValue({ status: 200, data });
    const { result } = renderHook(() => useCubeFile());

    await act(() => result.current.setFile(cubeFile));

    expect(result.current.file).toEqual({ name: "cube.txt", data });
    expect(result.current.loading).toBe(false);
  });

  it("shows a server error and stops loading", async () => {
    (upload as jest.Mock).mockResolvedValue({ status: 500 });
    const { result } = renderHook(() => useCubeFile());

    await act(() => result.current.setFile(cubeFile));

    expect(result.current.file).toEqual({
      name: "cube.txt",
      error: "Return Code: 500",
    });
    expect(result.current.loading).toBe(false);
  });

  it("shows a network failure and stops loading", async () => {
    (upload as jest.Mock).mockRejectedValue(new TypeError("Failed to fetch"));
    const { result } = renderHook(() => useCubeFile());

    await act(() => result.current.setFile(cubeFile));

    expect(result.current.file).toEqual({
      name: "cube.txt",
      error: "Failed to fetch",
    });
    expect(result.current.loading).toBe(false);
  });
});
