/**
 * @jest-environment node
 */
import type { NextApiRequest, NextApiResponse } from "next";

// Stands in for the database: what's in the log right now
let stored: { id: string }[] = [];
const newest = (take = 10) => stored.toReversed().slice(0, take);

jest.mock("backend/libs/db", () => ({
  __esModule: true,
  default: {
    // (Each query reads the log when it runs; a transaction reads them all at once)
    game: {
      findUnique: jest.fn((args) => ({
        run: () => ({
          id: "g1",
          hostId: "host",
          watchers: [],
          log: newest(args.select.log.take),
        }),
      })),
    },
    logEntry: { count: jest.fn(() => ({ run: () => stored.length })) },
    $transaction: jest.fn(async (queries: { run: () => unknown }[]) =>
      queries.map((query) => query.run()),
    ),
  },
}));
jest.mock("backend/libs/auth", () => ({ getReqSessionId: () => "host" }));

import prisma from "backend/libs/db";
import apiHandler from "backend/controllers/getLog.controller";

const URL = "2xbxhPyoA";

async function getLog(query: Record<string, string> = {}) {
  const res = {
    statusCode: 0,
    body: undefined as any,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(body: unknown) {
      this.body = body;
      return this;
    },
    send(body: unknown) {
      this.body = body;
      return this;
    },
    end() {
      return this;
    },
  };
  await apiHandler(
    { query: { url: URL, ...query } } as unknown as NextApiRequest,
    res as unknown as NextApiResponse,
  );
  return res;
}

beforeEach(() => {
  jest.clearAllMocks();
  stored = [{ id: "e0" }, { id: "e1" }, { id: "e2" }];
});

describe("game log endpoint", () => {
  it("reads the page and the total together", async () => {
    // An entry written between the two reads, if they were separate
    (prisma.game.findUnique as jest.Mock).mockImplementationOnce((args) => {
      const page = {
        run: () => ({
          id: "g1",
          hostId: "host",
          watchers: [],
          log: newest(args.select.log.take),
        }),
      };
      stored = [...stored, { id: "e3" }];
      return page;
    });

    const res = await getLog();
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(res.statusCode).toBe(200);
    // The total matches the page it came with (the client places entries at
    // total - page length, so the newest entry must be index total - 1)
    expect(res.body.total).toBe(4);
    expect(res.body.log[0].id).toBe("e3");
  });

  it("orders entries that share a time the same way every time", async () => {
    await getLog();
    await getLog({ offset: "0" });
    const [newestFirst, oldestFirst] = (
      prisma.game.findUnique as jest.Mock
    ).mock.calls.map(([args]) => args.select.log.orderBy);
    expect(newestFirst).toEqual([{ time: "desc" }, { id: "desc" }]);
    expect(oldestFirst).toEqual([{ time: "asc" }, { id: "asc" }]);
  });
});
