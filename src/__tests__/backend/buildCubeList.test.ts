/**
 * @jest-environment node
 */
import type { Card } from "@prisma-gen/client";

jest.mock("backend/libs/db", () => ({
  __esModule: true,
  default: { card: { findMany: jest.fn() } },
}));

import prisma from "backend/libs/db";
import buildCubeList, {
  MAX_LIST_CARDS,
} from "backend/services/setup/buildCubeList";

const printing = (
  uuid: string,
  normalName: string,
  over: Partial<Card> = {},
): Card =>
  ({ uuid, normalName, preferredArt: false, img: null, ...over }) as Card;

/** The cards table (findMany returns the printings of the names asked for) */
const useCards = (cards: Card[]) =>
  (prisma.card.findMany as jest.Mock).mockImplementation(
    async ({ where }) =>
      cards.filter(({ normalName }) => where.normalName.in.includes(normalName)),
  );

beforeEach(() => jest.clearAllMocks());

describe("buildCubeList", () => {
  it("matches names to cards and lists the ones not found", async () => {
    useCards([printing("u-bolt", "lightning bolt")]);
    const result = await buildCubeList(["Lightning Bolt", "Not A Card"]);
    expect(result).toEqual({ accepted: ["u-bolt"], rejected: ["Not A Card"] });
  });

  it("lists cards not found as written in the list (only trimmed)", async () => {
    useCards([]);
    const result = await buildCubeList([
      "  Æther Vial ",
      "Panic on Amity Island",
      "Jace, the Mind-Sculptor",
    ]);
    expect(result.rejected).toEqual([
      "Æther Vial",
      "Panic on Amity Island",
      "Jace, the Mind-Sculptor",
    ]);
  });

  it("keeps repeated names as copies, but looks each name up once", async () => {
    useCards([printing("u-bolt", "lightning bolt")]);
    const result = await buildCubeList([
      "Lightning Bolt",
      "lightning bolt",
      "Lightning Bolt",
    ]);
    expect(result.accepted).toEqual(["u-bolt", "u-bolt", "u-bolt"]);
    expect(prisma.card.findMany).toHaveBeenCalledWith({
      where: { normalName: { in: ["lightning bolt"] } },
    });
  });

  it("picks the preferred art, else a printing with an image, else the first", async () => {
    useCards([
      printing("a1", "alpha"),
      printing("a2", "alpha", { preferredArt: true }),
      printing("b1", "beta"),
      printing("b2", "beta", { img: "b2.jpg" }),
      printing("c1", "gamma"),
      printing("c2", "gamma"),
    ]);
    const result = await buildCubeList(["Alpha", "Beta", "Gamma"]);
    expect(result.accepted).toEqual(["a2", "b2", "c1"]);
  });

  it("skips blank lines and comments, and stops at the sideboard", async () => {
    useCards([printing("u-bolt", "lightning bolt"), printing("u-ok", "ok")]);
    const result = await buildCubeList([
      "# My cube",
      "Lightning Bolt",
      "  ",
      "Sideboard",
      "Ok",
    ]);
    expect(result).toEqual({ accepted: ["u-bolt"], rejected: [] });
  });

  it("rejects a list with too many cards, without looking anything up", async () => {
    const names = Array.from({ length: MAX_LIST_CARDS + 1 }, (_, i) => `C${i}`);
    await expect(buildCubeList(names)).rejects.toThrow(/too long/);
    expect(prisma.card.findMany).not.toHaveBeenCalled();
  });

  it("allows a list right at the limit (comments don't count)", async () => {
    useCards([printing("u-bolt", "lightning bolt")]);
    const names = [
      "# comment",
      ...Array.from({ length: MAX_LIST_CARDS }, () => "Lightning Bolt"),
    ];
    const result = await buildCubeList(names);
    expect(result.accepted).toHaveLength(MAX_LIST_CARDS);
  });
});
