/**
 * @jest-environment node
 */

// The cards table, returned in whatever order findMany is asked for
const rows = [
  {
    uuid: "c",
    name: "Dirge Bat",
    flavorName: "Battra, Dark Destroyer",
    side: null,
    normalName: "dirge bat",
  },
  {
    uuid: "a",
    name: "Fire // Ice",
    flavorName: null,
    side: "a",
    normalName: "fire",
  },
  {
    uuid: "b",
    name: "Fire // Ice",
    flavorName: null,
    side: "b",
    normalName: null,
  },
  {
    uuid: "d",
    name: "Lim-Dûl's Vault",
    flavorName: null,
    side: null,
    normalName: "lim duls vault",
  },
];
const updated: any[] = [];

jest.mock("backend/libs/db", () => ({
  __esModule: true,
  default: {
    card: {
      count: jest.fn(async () => rows.length),
      findMany: jest.fn(async ({ orderBy, skip, take }) => {
        const sorted = orderBy
          ? [...rows].sort((x, y) => x.uuid.localeCompare(y.uuid))
          : rows;
        return sorted.slice(skip, skip + take).map((row) => ({ ...row }));
      }),
    },
  },
}));
jest.mock("backend/utils/db/db.utils", () => ({
  createMultiUpdate: () => async (data: any[]) => {
    updated.push(...data);
    return data.length;
  },
}));

import prisma from "backend/libs/db";
import { customDbModify } from "backend/services/db/updateDb";
import { getNormalName } from "backend/utils/db/card.utils";

beforeEach(() => {
  jest.clearAllMocks();
  updated.length = 0;
});

describe("getNormalName", () => {
  it("looks up front faces by flavor name, then name", () => {
    expect(
      getNormalName({
        name: "Dirge Bat",
        flavorName: "Battra, Dark Destroyer",
      }),
    ).toBe("battra dark destroyer");
    expect(getNormalName({ name: "Fire // Ice", side: "a" })).toBe("fire");
  });

  it("leaves other faces out of name lookups", () => {
    expect(getNormalName({ name: "Fire // Ice", side: "b" })).toBeNull();
  });
});

describe("customDbModify (seed --modify)", () => {
  const modifyNormalNames = () =>
    customDbModify(
      "card",
      ["uuid"],
      ["normalName"],
      (card) => ({ normalName: getNormalName(card) }),
      ["name", "flavorName", "side"],
      false,
      2,
    );

  it("pages through the table in a stable order", async () => {
    await modifyNormalNames();
    const calls = (prisma.card.findMany as jest.Mock).mock.calls;
    expect(calls).toHaveLength(2);
    calls.forEach(([args]) => expect(args.orderBy).toEqual([{ uuid: "asc" }]));
  });

  it("only updates cards whose normal name doesn't match the importer's", async () => {
    await modifyNormalNames();
    expect(updated).toEqual([
      expect.objectContaining({
        uuid: "c",
        normalName: "battra dark destroyer",
      }),
    ]);
  });
});
