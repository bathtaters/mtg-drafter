/**
 * @jest-environment node
 */
import type { GameNamespace } from "backend/controllers/game.socket.d";
import { BOT, rotoAnswerSeconds, rotoAutopickSeconds } from "assets/constants";
import { RotoError } from "backend/utils/roto/roto.utils";

jest.mock("backend/libs/db", () => ({
  __esModule: true,
  default: { player: { update: jest.fn() } },
}));
jest.mock("backend/libs/metrics", () => ({
  metrics: { picksMade: { inc: jest.fn() } },
}));
jest.mock("backend/services/roto/roto.services", () => ({
  getRotoSnapshot: jest.fn(),
  autoPickFor: jest.fn(),
  rotoPick: jest.fn(),
}));

import {
  continueDraft,
  ensureRunning,
} from "backend/services/roto/roto.runtime";
import {
  autoPickFor,
  getRotoSnapshot,
  rotoPick,
} from "backend/services/roto/roto.services";

const GAME = "game1";
const URL = "url1";
const SEAT = "seat1";
const SESSION = "session1";
const PICK_MS = 30_000;

// -- Fakes -- \\

/** The game as the runtime reads it; a pick moves the turn on (draft over) */
let game: any;
const seat = (over: Record<string, any> = {}) => ({
  id: SEAT,
  sessionId: SESSION,
  autopick: false,
  timer: Date.now() + PICK_MS,
  ...over,
});
const setGame = (
  current: ReturnType<typeof seat> | null,
  timerBase: number | null = 1,
) => {
  game = {
    id: GAME,
    url: URL,
    type: "rotisserie",
    timerBase,
    pause: null,
    picksMade: 0,
    current,
  };
};
const picked = (cardId: string) => {
  game = { ...game, current: null, picksMade: game.picksMade + 1 };
  return {
    gameId: GAME,
    playerId: SEAT,
    gameCardId: cardId,
    timer: null,
    pause: null,
    autopickOff: false,
  };
};

type FakeSocket = { data: { sessionId: string | null }; ask: jest.Mock };
/** A connected browser that answers `requestPick` with `answer` */
const browser = (
  answer: () => Promise<unknown>,
  sessionId: string | null = SESSION,
): FakeSocket => {
  const ask = jest.fn(answer);
  return Object.assign(
    { data: { sessionId }, ask },
    { timeout: () => ({ emitWithAck: ask }) },
  );
};

type FakeNamespace = GameNamespace & { emit: jest.Mock };
const servers = { _nsps: new Map<string, FakeNamespace>() };
/** The game's namespace (replaces any earlier one, like a reconnect does) */
const namespace = (...sockets: FakeSocket[]) => {
  const nsp = {
    emit: jest.fn(),
    server: servers,
    sockets: new Map(sockets.map((socket, i) => [`s${i}`, socket])),
  } as unknown as FakeNamespace;
  servers._nsps.set(`/game/${URL}`, nsp);
  return nsp;
};
const claimsOn = (nsp: FakeNamespace) =>
  nsp.emit.mock.calls
    .filter(([event]) => event === "updateClaim")
    .map(([, claim]) => claim.gameCardId);

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  servers._nsps.clear();
  (getRotoSnapshot as jest.Mock).mockImplementation(async () => game);
  (autoPickFor as jest.Mock).mockImplementation(async () => picked("auto"));
  (rotoPick as jest.Mock).mockImplementation(async (_id, cardId) =>
    picked(cardId),
  );
});
afterEach(() => {
  jest.useRealTimers();
});

// -- Tests -- \\

describe("rotisserie timer: bots and autopick", () => {
  it("picks for a bot after the short delay, without asking anyone", async () => {
    setGame(seat({ sessionId: BOT, timer: null }), null);
    const nsp = namespace();
    await continueDraft(nsp, GAME);

    await jest.advanceTimersByTimeAsync(rotoAutopickSeconds * 1000);
    expect(autoPickFor).toHaveBeenCalledWith(SEAT, { n: 1 });
    expect(claimsOn(nsp)).toEqual(["auto"]);
  });

  it("emits through the namespace that replaced the old one", async () => {
    setGame(seat({ sessionId: BOT, timer: null }), null);
    const oldNsp = namespace();
    await continueDraft(oldNsp, GAME);

    // Everyone left (namespace dropped), then someone came back
    const newNsp = namespace();
    await ensureRunning(newNsp, { id: GAME });

    await jest.advanceTimersByTimeAsync(rotoAutopickSeconds * 1000);
    expect(claimsOn(newNsp)).toEqual(["auto"]);
    expect(claimsOn(oldNsp)).toEqual([]);
  });
});

describe("rotisserie timer: asking the player", () => {
  it("picks the card their browser answers with", async () => {
    setGame(seat());
    const tab = browser(async () => "cardx");
    const nsp = namespace(tab);
    await continueDraft(nsp, GAME);

    await jest.advanceTimersByTimeAsync(PICK_MS - 1);
    expect(tab.ask).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);

    expect(tab.ask).toHaveBeenCalledWith("requestPick", SEAT, 1);
    expect(rotoPick).toHaveBeenCalledWith(SEAT, "cardx", {
      sessionId: SESSION,
      n: 1,
    });
    expect(autoPickFor).not.toHaveBeenCalled();
    expect(claimsOn(nsp)).toEqual(["cardx"]);
  });

  it("only asks the player's own browsers, and takes the first answer", async () => {
    setGame(seat());
    const other = browser(async () => "cardo", "someone-else");
    const slow = browser(() => new Promise(() => {}));
    const fast = browser(async () => "cardf");
    namespace(other, slow, fast);
    await continueDraft(servers._nsps.get(`/game/${URL}`)!, GAME);

    await jest.advanceTimersByTimeAsync(PICK_MS);
    expect(other.ask).not.toHaveBeenCalled();
    expect(slow.ask).toHaveBeenCalled();
    expect(rotoPick).toHaveBeenCalledWith(SEAT, "cardf", expect.anything());
  });

  it("picks for them straight away when they aren't connected", async () => {
    setGame(seat());
    const nsp = namespace(browser(async () => "cardo", "someone-else"));
    await continueDraft(nsp, GAME);

    await jest.advanceTimersByTimeAsync(PICK_MS);
    expect(rotoPick).not.toHaveBeenCalled();
    expect(autoPickFor).toHaveBeenCalledWith(SEAT, { n: 1 });
    expect(claimsOn(nsp)).toEqual(["auto"]);
  });

  it("picks for them when they don't answer in time", async () => {
    setGame(seat());
    // (socket.io rejects once the timeout passes)
    const tab = browser(
      () =>
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("timeout")), rotoAnswerSeconds * 1000),
        ),
    );
    const nsp = namespace(tab);
    await continueDraft(nsp, GAME);

    await jest.advanceTimersByTimeAsync(PICK_MS);
    expect(tab.ask).toHaveBeenCalled();
    expect(autoPickFor).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(rotoAnswerSeconds * 1000);
    expect(autoPickFor).toHaveBeenCalledWith(SEAT, { n: 1 });
    expect(claimsOn(nsp)).toEqual(["auto"]);
  });

  it("picks for them when they leave it to the server", async () => {
    setGame(seat());
    const nsp = namespace(browser(async () => null));
    await continueDraft(nsp, GAME);

    await jest.advanceTimersByTimeAsync(PICK_MS);
    expect(rotoPick).not.toHaveBeenCalled();
    expect(autoPickFor).toHaveBeenCalledWith(SEAT, { n: 1 });
  });

  it("picks for them when the card they answered with was just taken", async () => {
    setGame(seat());
    (rotoPick as jest.Mock).mockRejectedValueOnce(
      new RotoError("Card was already picked or does not exist"),
    );
    const nsp = namespace(browser(async () => "cardx"));
    await continueDraft(nsp, GAME);

    await jest.advanceTimersByTimeAsync(PICK_MS);
    expect(rotoPick).toHaveBeenCalledTimes(1);
    expect(autoPickFor).toHaveBeenCalledWith(SEAT, { n: 1 });
    expect(claimsOn(nsp)).toEqual(["auto"]);
  });

  it("makes no pick if they picked while being asked", async () => {
    setGame(seat());
    let answer!: (cardId: string) => void;
    const nsp = namespace(browser(() => new Promise((res) => (answer = res))));
    await continueDraft(nsp, GAME);
    await jest.advanceTimersByTimeAsync(PICK_MS);

    // Their own pick got in first (see the rotoPick socket handler)
    game = { ...game, current: null, picksMade: 1 };
    answer("cardx");
    await jest.advanceTimersByTimeAsync(0);

    expect(rotoPick).not.toHaveBeenCalled();
    expect(autoPickFor).not.toHaveBeenCalled();
    expect(claimsOn(nsp)).toEqual([]);
  });

  it("asks once, even if the timer is re-armed while waiting", async () => {
    setGame(seat());
    let answer!: (cardId: string) => void;
    const tab = browser(() => new Promise((res) => (answer = res)));
    const nsp = namespace(tab);
    await continueDraft(nsp, GAME);
    await jest.advanceTimersByTimeAsync(PICK_MS);

    // e.g. someone reconnects, or the player switches autopick on
    await ensureRunning(nsp, { id: GAME });
    await continueDraft(nsp, GAME);
    await jest.advanceTimersByTimeAsync(0);
    expect(tab.ask).toHaveBeenCalledTimes(1);

    answer("cardx");
    await jest.advanceTimersByTimeAsync(0);
    expect(claimsOn(nsp)).toEqual(["cardx"]);
  });
});
