import {
  //   debounce,
  //   formatBytes,
  //   getObjectSum,
  //   mod,
  //   sameValueObject,
  //   spliceInPlace,
  //   throttle,
  //   camelToTitle,
  //   updateArrayIdx,
  appendIfNotInList,
} from "components/base/services/common.services";

it.todo("camelToTitle");
it.todo("mod");
it.todo("formatBytes");

it.todo("updateArrayIdx");
it.todo("spliceInPlace");
it.todo("sameValueObject");
it.todo("getObjectSum");

it.todo("throttle");
it.todo("debounce");

describe("appendIfNotInList", () => {
  const ack = () => {};

  it("skips an emit that's already queued", () => {
    const queue: any[][] = [["setLands", "p1", { w: 1, u: 2 }, ack]];
    expect(
      appendIfNotInList(queue, ["setLands", "p1", { w: 1, u: 2 }, () => {}]),
    ).toBe(-1);
    expect(queue).toHaveLength(1);
  });

  it("queues an emit with different data, even in objects and arrays", () => {
    const queue: any[][] = [["setLands", "p1", { w: 1, u: 2 }, ack]];
    expect(
      appendIfNotInList(queue, ["setLands", "p1", { w: 3, u: 0 }, ack]),
    ).toBe(2);
    expect(
      appendIfNotInList(queue, [
        "setQueue",
        "p1",
        [{ card: "a", backups: [] }],
        ack,
      ]),
    ).toBe(3);
    expect(
      appendIfNotInList(queue, [
        "setQueue",
        "p1",
        [{ card: "b", backups: [] }],
        ack,
      ]),
    ).toBe(4);
  });

  it("handles null and missing arguments", () => {
    const queue: any[][] = [["banSession", "g1", null, false, undefined]];
    expect(
      appendIfNotInList(queue, ["banSession", "g1", null, false, undefined]),
    ).toBe(-1);
    expect(
      appendIfNotInList(queue, ["banSession", "g1", "s2", false, undefined]),
    ).toBe(2);
  });
});
