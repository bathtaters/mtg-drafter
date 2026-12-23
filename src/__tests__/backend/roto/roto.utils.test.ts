import {
  getRotoPickSeconds,
  isAutopicking,
  getPickDeadline,
  normalizeSlots,
} from "backend/utils/roto/roto.utils";
import { BOT, rotoAutopickSeconds, rotoTimerSeconds } from "assets/constants";

describe("getRotoPickSeconds", () => {
  it("maps timerBase to seconds, with off for missing/out of range", () => {
    expect(getRotoPickSeconds(null)).toBe(0);
    expect(getRotoPickSeconds(0)).toBe(0);
    expect(getRotoPickSeconds(1)).toBe(rotoTimerSeconds[1]);
    expect(getRotoPickSeconds(99)).toBe(0);
  });
  it("uses the short autopick clock, even in an untimed game", () => {
    expect(getRotoPickSeconds(3, true)).toBe(rotoAutopickSeconds);
    expect(getRotoPickSeconds(null, true)).toBe(rotoAutopickSeconds);
  });
});

describe("getPickDeadline", () => {
  beforeAll(() => {
    jest.useFakeTimers().setSystemTime(1000);
  });
  afterAll(() => {
    jest.useRealTimers();
  });

  it("is null when untimed", () => {
    expect(getPickDeadline(0, null)).toBeNull();
    expect(getPickDeadline(null, null)).toBeNull();
  });
  it("adds the pick length to now", () => {
    expect(getPickDeadline(1, null)).toBe(1000 + 30_000);
    expect(getPickDeadline(1, null, true)).toBe(1000 + rotoAutopickSeconds * 1000);
  });
  it("measures from the pause time while paused", () => {
    expect(getPickDeadline(1, 500)).toBe(500 + 30_000);
    expect(getPickDeadline(1, BigInt(500))).toBe(500 + 30_000);
  });
});

describe("isAutopicking", () => {
  it("is true for players with autopick on and for bots", () => {
    expect(isAutopicking({ autopick: true, sessionId: "someone" })).toBe(true);
    expect(isAutopicking({ autopick: false, sessionId: BOT })).toBe(true);
  });
  it("is false for ordinary players and empty seats", () => {
    expect(isAutopicking({ autopick: false, sessionId: "someone" })).toBe(false);
    expect(isAutopicking({ autopick: false, sessionId: null })).toBe(false);
  });
});

describe("normalizeSlots", () => {
  it("removes repeated backups and the slot's own card", () => {
    expect(
      normalizeSlots([{ card: "A", backups: ["b", "A", "b", "c"] }]),
    ).toEqual([{ card: "A", backups: ["b", "c"] }]);
  });
  it("keeps the same card as a backup in different slots", () => {
    const slots = [
      { card: "A", backups: ["s"] },
      { card: "B", backups: ["s"] },
    ];
    expect(normalizeSlots(slots)).toEqual(slots);
  });
});

describe("autoPickFor", () => {
  it.todo("turns autopick off and clears the queue when every queued card is gone");
});
