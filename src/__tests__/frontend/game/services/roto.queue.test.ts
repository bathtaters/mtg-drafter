import {
  addToQueue,
  addBackup,
  removeSlot,
  removeFromSlot,
  moveSlot,
  moveInSlot,
  cleanQueue,
  nextQueuedPick,
  isPrimary,
  isQueued,
  slotCards,
} from "components/game/RotoBody/Queue/queue.utils";
import { rotoLimits } from "assets/constants";

const q = () => [
  { card: "A", backups: ["a1", "a2"] },
  { card: "B", backups: [] },
  { card: "C", backups: ["a1"] },
];

describe("queue lookups", () => {
  it("finds picks and backups", () => {
    expect(isPrimary(q(), "A")).toBe(true);
    expect(isPrimary(q(), "a1")).toBe(false);
    expect(isQueued(q(), "a1")).toBe(true);
    expect(isQueued(q(), "zzz")).toBe(false);
    expect(slotCards(q()[0])).toEqual(["A", "a1", "a2"]);
  });
});

describe("addToQueue", () => {
  it("appends a new pick", () => {
    expect(addToQueue(q(), "D")).toEqual([...q(), { card: "D", backups: [] }]);
  });
  it("ignores a card that's already a pick", () => {
    const slots = q();
    expect(addToQueue(slots, "B")).toBe(slots);
  });
  it("allows a card that's currently only a backup to also be a pick", () => {
    expect(isPrimary(addToQueue(q(), "a1"), "a1")).toBe(true);
  });
  it("stops at the queue limit", () => {
    const full = [...Array(rotoLimits.maxQueue)].map((_, i) => ({
      card: `c${i}`,
      backups: [],
    }));
    expect(addToQueue(full, "new")).toBe(full);
  });
});

describe("addBackup", () => {
  it("adds to the end of a slot's backups", () => {
    expect(addBackup(q(), 1, "x")[1]).toEqual({ card: "B", backups: ["x"] });
  });
  it("lets one card back up several picks", () => {
    const next = addBackup(q(), 1, "a1"); // a1 already backs up A and C
    expect(next[1].backups).toEqual(["a1"]);
    expect(next[0].backups).toContain("a1");
  });
  it("lets a pick also be another pick's backup", () => {
    expect(addBackup(q(), 1, "A")[1].backups).toEqual(["A"]);
  });
  it("ignores duplicates within a slot and bad slots", () => {
    const slots = q();
    expect(addBackup(slots, 0, "a1")).toBe(slots); // already a backup there
    expect(addBackup(slots, 0, "A")).toBe(slots); // it's the pick there
    expect(addBackup(slots, 9, "x")).toBe(slots);
    expect(addBackup(slots, -1, "x")).toBe(slots);
  });
  it("stops at the backup limit", () => {
    const slots = [
      {
        card: "A",
        backups: [...Array(rotoLimits.maxBackups)].map((_, i) => `b${i}`),
      },
    ];
    expect(addBackup(slots, 0, "more")).toBe(slots);
  });
  it("doesn't mutate its input", () => {
    const slots = q();
    addBackup(slots, 1, "x");
    expect(slots).toEqual(q());
  });
});

describe("removeSlot / removeFromSlot", () => {
  it("removes a whole slot", () => {
    expect(removeSlot(q(), 1).map((s) => s.card)).toEqual(["A", "C"]);
    const slots = q();
    expect(removeSlot(slots, 7)).toBe(slots);
  });
  it("removing a backup keeps the pick", () => {
    expect(removeFromSlot(q(), 0, 1)[0]).toEqual({
      card: "A",
      backups: ["a2"],
    });
  });
  it("removing the pick promotes the first backup", () => {
    expect(removeFromSlot(q(), 0, 0)[0]).toEqual({
      card: "a1",
      backups: ["a2"],
    });
  });
  it("removing the only card drops the slot", () => {
    expect(removeFromSlot(q(), 1, 0).map((s) => s.card)).toEqual(["A", "C"]);
  });
  it("ignores bad indexes", () => {
    const slots = q();
    expect(removeFromSlot(slots, 0, 9)).toBe(slots);
    expect(removeFromSlot(slots, 9, 0)).toBe(slots);
    expect(removeFromSlot(slots, 0, -1)).toBe(slots);
  });
});

describe("moveSlot", () => {
  it("moves picks up and down", () => {
    expect(moveSlot(q(), 1, -1).map((s) => s.card)).toEqual(["B", "A", "C"]);
    expect(moveSlot(q(), 0, 1).map((s) => s.card)).toEqual(["B", "A", "C"]);
  });
  it("stops at the ends", () => {
    const slots = q();
    expect(moveSlot(slots, 0, -1)).toBe(slots);
    expect(moveSlot(slots, 2, 1)).toBe(slots);
    expect(moveSlot(slots, 5, 1)).toBe(slots);
  });
});

describe("moveInSlot", () => {
  it("reorders backups", () => {
    expect(moveInSlot(q(), 0, 2, -1)[0]).toEqual({
      card: "A",
      backups: ["a2", "a1"],
    });
  });
  it("moving the first backup up makes it the pick", () => {
    expect(moveInSlot(q(), 0, 1, -1)[0]).toEqual({
      card: "a1",
      backups: ["A", "a2"],
    });
  });
  it("moving the pick down promotes the first backup", () => {
    expect(moveInSlot(q(), 0, 0, 1)[0]).toEqual({
      card: "a1",
      backups: ["A", "a2"],
    });
  });
  it("stops at the ends of the slot", () => {
    const slots = q();
    expect(moveInSlot(slots, 0, 0, -1)).toBe(slots);
    expect(moveInSlot(slots, 0, 2, 1)).toBe(slots);
    expect(moveInSlot(slots, 1, 0, 1)).toBe(slots); // single card
    expect(moveInSlot(slots, 9, 0, 1)).toBe(slots);
  });
});

describe("cleanQueue", () => {
  const taken =
    (...ids: string[]) =>
    (id: string) =>
      ids.includes(id);

  it("is a no-op when nothing was taken", () => {
    const slots = q();
    expect(cleanQueue(slots, taken())).toBe(slots);
    expect(cleanQueue(slots, taken("zzz"))).toBe(slots);
  });
  it("drops taken backups", () => {
    expect(cleanQueue(q(), taken("a2"))[0]).toEqual({
      card: "A",
      backups: ["a1"],
    });
  });
  it("promotes a backup when the pick was taken", () => {
    expect(cleanQueue(q(), taken("A"))[0]).toEqual({
      card: "a1",
      backups: ["a2"],
    });
  });
  it("removes slots with nothing left", () => {
    expect(cleanQueue(q(), taken("B")).map((s) => s.card)).toEqual(["A", "C"]);
    expect(cleanQueue(q(), taken("C", "a1")).map((s) => s.card)).toEqual([
      "A",
      "B",
    ]);
  });
  it("handles an empty queue", () => {
    expect(cleanQueue([], taken("A"))).toEqual([]);
  });
});

describe("nextQueuedPick", () => {
  it("returns what the server would pick", () => {
    const taken =
      (...ids: string[]) =>
      (id: string) =>
        ids.includes(id);
    expect(nextQueuedPick(q(), taken())).toEqual({
      slot: 0,
      card: "A",
      isBackup: false,
    });
    expect(nextQueuedPick(q(), taken("A"))).toEqual({
      slot: 0,
      card: "a1",
      isBackup: true,
    });
    expect(nextQueuedPick(q(), taken("A", "a1", "a2", "B"))).toEqual({
      slot: 2,
      card: "C",
      isBackup: false,
    });
    expect(nextQueuedPick(q(), taken("A", "a1", "a2", "B", "C"))).toBeNull();
    expect(nextQueuedPick([], taken())).toBeNull();
  });
});
