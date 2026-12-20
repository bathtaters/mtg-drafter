import type { CubeFile, GameOptions } from "types/setup";
import { adaptOptions } from "components/setup/services/setup.utils";
import { newGameURL } from "assets/urls";
import { rotoOptions } from "types/setup.validation";
import { rotoTimerText } from "assets/strings";
import { rotoTimerSeconds, setupDefaults } from "assets/constants";
import { draftTypes } from "types/setup";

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
  it("produces options the server schema accepts", () => {
    const uuid = "123e4567-e89b-12d3-a456-426614174000";
    const adapted = adaptOptions(
      options({ type: "Rotisserie", pickCount: "1" }),
      { name: "c", data: { accepted: [uuid], rejected: [] } },
    );
    expect(rotoOptions.safeParse(adapted).success).toBe(true);
  });
});

describe("rotisserie setup constants", () => {
  it("has a label for every timer length", () => {
    expect(rotoTimerText).toHaveLength(rotoTimerSeconds.length);
  });
  it("accepts every timer index but nothing past the table", () => {
    const base = { name: "x", playerCount: 2, pickCount: 1, cardList: [] };
    rotoTimerSeconds.forEach((_, timer) =>
      expect(rotoOptions.safeParse({ ...base, timer }).success).toBe(true),
    );
    expect(
      rotoOptions.safeParse({ ...base, timer: rotoTimerSeconds.length })
        .success,
    ).toBe(false);
  });
  it("has an endpoint for every draft type", () => {
    draftTypes.forEach((type) =>
      expect(newGameURL(type)).toMatch(/^\/api\/setup\//),
    );
    expect(newGameURL("Rotisserie")).toBe("/api/setup/roto");
    expect(newGameURL("Cube")).toBe("/api/setup/cube");
    expect(newGameURL("Booster")).toBe("/api/setup/booster");
  });
});
