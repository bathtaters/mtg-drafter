import "@testing-library/jest-dom";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SetupForm from "components/setup/SetupForm";
import { post, upload } from "components/base/libs/fetch";

jest.mock("next/router", () => ({
  useRouter: () => ({ push: jest.fn().mockResolvedValue(true) }),
}));
// react-dnd ships ES modules Jest can't load; drag & drop isn't under test here
jest.mock("react-dnd-html5-backend", () => ({ NativeTypes: { FILE: "file" } }));
jest.mock("components/base/DragDrop/DragBlock", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
jest.mock("components/base/libs/fetch", () => ({
  upload: jest.fn(),
  post: jest.fn(),
}));

const cards = (n: number) =>
  [...Array(n)].map(
    (_, i) => `123e4567-e89b-12d3-a456-4266141740${String(i).padStart(2, "0")}`,
  );

const renderForm = () => render(<SetupForm setList={[]} />);

const startButton = () => screen.getByRole("button", { name: /start draft/i });
const sliders = () => screen.getAllByRole("slider") as HTMLInputElement[];

async function loadCube(accepted: string[]) {
  (upload as jest.Mock).mockResolvedValue({
    status: 200,
    data: { accepted, rejected: [] },
  });
  const input = document.querySelector("input[type=file]") as HTMLInputElement;
  fireEvent.change(input, {
    target: { files: [new File(["x"], "cube.txt", { type: "text/plain" })] },
  });
  await screen.findByText(/Found \d+ of \d+ cards/);
}

describe("SetupForm: Rotisserie", () => {
  beforeEach(() => jest.clearAllMocks());

  it("offers Rotisserie as a third draft type", () => {
    renderForm();
    ["Cube", "Booster", "Rotisserie"].forEach((tab) =>
      expect(screen.getByText(tab)).toBeInTheDocument(),
    );
  });

  it("shows the roto options when selected, and keeps Cube/Booster forms intact", () => {
    renderForm();
    expect(screen.queryByText("Picks Each")).not.toBeInTheDocument();
    expect(screen.getByText("Pack Size")).toBeInTheDocument(); // cube form

    fireEvent.click(screen.getByText("Rotisserie"));
    expect(screen.getByText("Picks Each")).toBeInTheDocument();
    expect(screen.getByText("Cube File")).toBeInTheDocument();
    expect(screen.queryByText("Pack Size")).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("Booster"));
    expect(screen.queryByText("Picks Each")).not.toBeInTheDocument();
    expect(screen.getByText("Include Basic Lands")).toBeInTheDocument();
  });

  it("uses the roto timer scale (Off ... 24hr), separate from cube timers", () => {
    renderForm();
    fireEvent.click(screen.getByText("Rotisserie"));
    const timer = sliders()[2];
    expect(timer.max).toBe("7");
    fireEvent.change(timer, { target: { value: "7" } });
    expect(screen.getByText("24hr")).toBeInTheDocument();
  });

  it("requires a name and a cube file before starting", async () => {
    renderForm();
    fireEvent.click(screen.getByText("Rotisserie"));
    expect(startButton()).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText("Enter Title"), {
      target: { value: "My Roto" },
    });
    expect(startButton()).toBeDisabled(); // still no file

    await loadCube(cards(500));
    expect(startButton()).toBeEnabled(); // default 8 players x 45 = 360 <= 500
  });

  it("blocks starting when the pool is too small and says why", async () => {
    renderForm();
    fireEvent.click(screen.getByText("Rotisserie"));
    fireEvent.change(screen.getByPlaceholderText("Enter Title"), {
      target: { value: "Small" },
    });
    await loadCube(cards(100)); // needs 360

    expect(screen.getByText(/Pool: 100 cards · Needs 360/)).toBeInTheDocument();
    expect(screen.getByText(/add cards or reduce picks/i)).toBeInTheDocument();
    expect(startButton()).toBeDisabled();

    // 4 players x 10 picks = 40 <= 100
    fireEvent.change(sliders()[0], { target: { value: "4" } });
    fireEvent.change(sliders()[1], { target: { value: "10" } });
    expect(screen.getByText(/Pool: 100 cards · Needs 40/)).toBeInTheDocument();
    expect(
      screen.queryByText(/add cards or reduce picks/i),
    ).not.toBeInTheDocument();
    expect(startButton()).toBeEnabled();
  });

  it("submits roto options to the roto endpoint", async () => {
    (post as jest.Mock).mockResolvedValue({
      status: 200,
      data: { url: "abc" },
    });
    renderForm();
    fireEvent.click(screen.getByText("Rotisserie"));
    fireEvent.change(screen.getByPlaceholderText("Enter Title"), {
      target: { value: "Send It" },
    });
    const pool = cards(60);
    await loadCube(pool);
    fireEvent.change(sliders()[0], { target: { value: "4" } });
    fireEvent.change(sliders()[1], { target: { value: "12" } });
    fireEvent.change(sliders()[2], { target: { value: "3" } });
    fireEvent.click(startButton());

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith("/api/setup/roto", {
      name: "Send It",
      playerCount: 4,
      timer: 3,
      pickCount: 12,
      cardList: pool,
    });
  });
});
