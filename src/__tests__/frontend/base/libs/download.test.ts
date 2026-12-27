import downloadTextFile from "components/base/libs/download";

// (jsdom has no object URLs or real downloads)
const createObjectURL = jest.fn(() => "blob:file");
const revokeObjectURL = jest.fn();
let clicked: HTMLAnchorElement | undefined;

beforeAll(() => {
  Object.assign(URL, { createObjectURL, revokeObjectURL });
});
beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  clicked = undefined;
  jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    // (The link must be on the page when clicked)
    if (document.body.contains(this)) clicked = this;
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe("downloadTextFile", () => {
  it("downloads the text under the given name", () => {
    downloadTextFile("my-deck", "1 Forest", ".txt");
    expect(clicked?.download).toBe("my-deck.txt");
    expect(clicked?.getAttribute("href")).toBe("blob:file");
  });

  it("leaves no link on the page", () => {
    downloadTextFile("a", "text");
    downloadTextFile("b", "text");
    expect(document.querySelectorAll("a")).toHaveLength(0);
  });

  it("releases the file shortly after, not straight away", () => {
    downloadTextFile("a", "text");
    expect(revokeObjectURL).not.toHaveBeenCalled();

    jest.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:file");
  });
});
