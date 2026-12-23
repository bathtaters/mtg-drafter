import type { CubeFile, GameOptions } from "types/setup";
import { adaptOptions } from "components/setup/services/setup.utils";
import { setupDefaults } from "assets/constants";

const file: CubeFile = {
  name: "cube.txt",
  data: { accepted: ["a", "b", "c"], rejected: [] },
};
const options = (over: Partial<GameOptions> = {}): GameOptions => ({
  ...setupDefaults,
  name: "Test",
  players: "4",
  ...over,
});

describe("adaptOptions (Rotisserie)", () => {
  it("maps form strings to numeric roto options", () => {
    expect(
      adaptOptions(
        options({ type: "Rotisserie", pickCount: "30", pickTimer: "2" }),
        file,
      ),
    ).toEqual({
      name: "Test",
      playerCount: 4,
      timer: 2,
      pickCount: 30,
      cardList: ["a", "b", "c"],
    });
  });
  it("uses its own timer, not the cube/booster timer", () => {
    const adapted = adaptOptions(
      options({ type: "Rotisserie", timer: "9", pickTimer: "1" }),
      file,
    ) as { timer: number };
    expect(adapted.timer).toBe(1);
  });
  it("tolerates a missing file", () => {
    const adapted = adaptOptions(options({ type: "Rotisserie" }), null) as {
      cardList: string[];
    };
    expect(adapted.cardList).toEqual([]);
  });
  it("still adapts cube and booster options as before", () => {
    expect(
      adaptOptions(options({ type: "Cube", timer: "3" }), file),
    ).toMatchObject({
      playerCount: 4,
      timer: 3,
      roundCount: 3,
      packSize: 15,
    });
    expect(adaptOptions(options({ type: "Booster" }), null)).toMatchObject({
      playerCount: 4,
      basics: true,
    });
  });
});
