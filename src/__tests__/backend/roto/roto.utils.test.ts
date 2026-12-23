import {
  getRotoPickSeconds,
  isAutopicking,
  getPickDeadline,
  rowsToSlots,
  slotRowIdsContaining,
  normalizeSlots,
  RotoError,
} from "backend/utils/roto/roto.utils";
import { queueSlots, playerOrder } from "types/roto.validation";
import {
  BOT,
  rotoAutopickSeconds,
  rotoLimits,
  rotoTimerSeconds,
} from "assets/constants";

// 24-char lowercase ids that satisfy cuid2 validation
const id = (n: number) => `c${String(n).padStart(23, "a")}`;

describe("getRotoPickSeconds", () => {
  it("maps timerBase to seconds, with off for missing/out of range", () => {
    expect(getRotoPickSeconds(null)).toBe(0);
    expect(getRotoPickSeconds(0)).toBe(0);
    expect(getRotoPickSeconds(1)).toBe(rotoTimerSeconds[1]);
    expect(getRotoPickSeconds(rotoTimerSeconds.length - 1)).toBe(86400);
    expect(getRotoPickSeconds(99)).toBe(0);
  });
});

describe("getPickDeadline", () => {
  it("is null when untimed", () => {
    expect(getPickDeadline(0, null, 1000)).toBeNull();
    expect(getPickDeadline(null, null, 1000)).toBeNull();
  });
  it("adds the pick length to now", () => {
    expect(getPickDeadline(1, null, 1000)).toBe(1000 + 30_000);
  });
  it("measures from the pause time while paused", () => {
    expect(getPickDeadline(1, 500, 99_999)).toBe(500 + 30_000);
    expect(getPickDeadline(1, BigInt(500), 99_999)).toBe(500 + 30_000);
  });
});

describe("queue rows <-> slots", () => {
  const rows = [
    { id: "p2", order: 1, parentId: null, cardId: "B" },
    { id: "p1", order: 0, parentId: null, cardId: "A" },
    { id: "b2", order: 1, parentId: "p1", cardId: "a2" },
    { id: "b1", order: 0, parentId: "p1", cardId: "a1" },
    { id: "b3", order: 0, parentId: "p2", cardId: "a1" }, // shared backup
  ];

  it("rowsToSlots orders primaries and their backups", () => {
    expect(rowsToSlots(rows)).toEqual([
      { card: "A", backups: ["a1", "a2"] },
      { card: "B", backups: ["a1"] },
    ]);
  });
  it("rowsToSlots handles an empty queue", () => {
    expect(rowsToSlots([])).toEqual([]);
  });
  it("slotRowIdsContaining finds slots where the card is the pick", () => {
    expect(slotRowIdsContaining(rows, "A")).toEqual(["p1"]);
  });
  it("slotRowIdsContaining finds every slot where the card is a backup", () => {
    expect(slotRowIdsContaining(rows, "a1").sort()).toEqual(["p1", "p2"]);
  });
  it("slotRowIdsContaining ignores cards not in the queue", () => {
    expect(slotRowIdsContaining(rows, "zzz")).toEqual([]);
  });
});

describe("normalizeSlots", () => {
  it("removes repeated backups and the slot's own card", () => {
    expect(
      normalizeSlots([{ card: "A", backups: ["b", "A", "b", "c"] }]),
    ).toEqual([{ card: "A", backups: ["b", "c"] }]);
  });
  it("keeps the same card as a backup in different slots", () => {
    expect(
      normalizeSlots([
        { card: "A", backups: ["s"] },
        { card: "B", backups: ["s"] },
      ]),
    ).toEqual([
      { card: "A", backups: ["s"] },
      { card: "B", backups: ["s"] },
    ]);
  });
});

describe("RotoError", () => {
  it("has a non-prisma code so retries are skipped", () => {
    const err = new RotoError("nope");
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toBe("nope");
    expect(err.code).toBe("ROTO");
  });
  it("is a real failure unless flagged stale (lost a race)", () => {
    expect(new RotoError("boom").stale).toBe(false);
    expect(new RotoError("lost the race", true).stale).toBe(true);
  });
});

describe("validation", () => {
  it("accepts a normal queue", () => {
    expect(
      queueSlots.safeParse([{ card: id(1), backups: [id(2), id(3)] }]).success,
    ).toBe(true);
    expect(queueSlots.safeParse([]).success).toBe(true);
  });
  it("rejects bad ids and oversized queues", () => {
    expect(
      queueSlots.safeParse([{ card: "Not A Card!", backups: [] }]).success,
    ).toBe(false);
    expect(
      queueSlots.safeParse([
        {
          card: id(1),
          backups: [...Array(rotoLimits.maxBackups + 1)].map((_, i) =>
            id(i + 2),
          ),
        },
      ]).success,
    ).toBe(false);
    expect(
      queueSlots.safeParse(
        [...Array(rotoLimits.maxQueue + 1)].map((_, i) => ({
          card: id(i),
          backups: [],
        })),
      ).success,
    ).toBe(false);
  });
  it("validates seat order lists", () => {
    expect(playerOrder.safeParse([id(1), id(2)]).success).toBe(true);
    expect(playerOrder.safeParse([]).success).toBe(false);
    expect(playerOrder.safeParse(["BAD ID"]).success).toBe(false);
  });
});

describe("autopick mode", () => {
  it("shrinks the pick clock to the short autopick delay", () => {
    expect(getRotoPickSeconds(3, true)).toBe(rotoAutopickSeconds);
    expect(getRotoPickSeconds(3, false)).toBe(rotoTimerSeconds[3]);
    expect(rotoAutopickSeconds).toBeGreaterThan(0);
    expect(rotoAutopickSeconds).toBeLessThan(rotoTimerSeconds[1]); // shorter than any real timer
  });
  it("applies even when the game has no pick timer", () => {
    expect(getRotoPickSeconds(null, true)).toBe(rotoAutopickSeconds);
    expect(getRotoPickSeconds(0, true)).toBe(rotoAutopickSeconds);
    expect(getRotoPickSeconds(0, false)).toBe(0);
    expect(getRotoPickSeconds(99, true)).toBe(rotoAutopickSeconds);
  });
  it("gives a deadline of now + the autopick delay", () => {
    expect(getPickDeadline(3, null, 1000, true)).toBe(
      1000 + rotoAutopickSeconds * 1000,
    );
    expect(getPickDeadline(null, null, 1000, true)).toBe(
      1000 + rotoAutopickSeconds * 1000,
    );
    expect(getPickDeadline(null, null, 1000, false)).toBeNull();
  });
  it("measures from the pause time while paused, like any other deadline", () => {
    expect(getPickDeadline(1, 500, 99_999, true)).toBe(
      500 + rotoAutopickSeconds * 1000,
    );
  });
});

describe("isAutopicking", () => {
  it("is true for a player who switched autopick on", () => {
    expect(isAutopicking({ autopick: true, sessionId: "someone" })).toBe(true);
    expect(isAutopicking({ autopick: true })).toBe(true);
  });
  it("is true for bots, which are always on autopick", () => {
    expect(isAutopicking({ autopick: false, sessionId: BOT })).toBe(true);
    expect(isAutopicking({ sessionId: BOT })).toBe(true);
  });
  it("is false for ordinary players and empty seats", () => {
    expect(isAutopicking({ autopick: false, sessionId: "someone" })).toBe(
      false,
    );
    expect(isAutopicking({ autopick: false, sessionId: null })).toBe(false);
    expect(isAutopicking({})).toBe(false);
    expect(isAutopicking({ autopick: null })).toBe(false);
  });
  it("puts bots on the same short clock as autopick players, even in an untimed game", () => {
    const seconds = (
      seat: Parameters<typeof isAutopicking>[0],
      timerBase: number | null,
    ) => getRotoPickSeconds(timerBase, isAutopicking(seat));
    expect(seconds({ sessionId: BOT }, null)).toBe(rotoAutopickSeconds);
    expect(seconds({ autopick: true }, 5)).toBe(rotoAutopickSeconds);
    expect(seconds({ sessionId: "human" }, 5)).toBe(rotoTimerSeconds[5]);
    expect(seconds({ sessionId: "human" }, null)).toBe(0);
  });
});
