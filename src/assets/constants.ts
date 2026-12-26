import type { GameOptions } from "types/setup";
import type { RetryOptions } from "backend/libs/retry";
import type { BoosterType, Layout } from "types/scryfall";
import type { LogOptions, TimerOptions, CardFull, LogAction } from "types/game";
import cardZoomLevels from "components/game/CardToolbar/cardZoomLevels";
import { Direction } from "types/game";
import { allActions } from "types/logs";

//  Settings

export const storageDefaults = Object.freeze({
    zoom: Math.round(cardZoomLevels.length / 2),
    deckSize: 40,
    sideboardLands: 5,
    showArt: true,
    sortBy: 0,
    logActions: allActions,
    hostModalSection: 1,
    rotoHideTaken: true,
    rotoPoolView: "list",
    rotoQueueOpen: true,
    exportFormat: "text",
    exportNoBasics: false,
  }),
  shareGame = {
    title: "Mtg Drafter",
    message: "Join the draft",
    url: (gameUrl: string) => `/game/${gameUrl}`,
  },
  shareWatch = {
    title: "Mtg Drafter",
    message: "Observe the draft",
    url: (gameUrl: string) => `/game/watch/${gameUrl}`,
  },
  logOptions: LogOptions = {
    hideHost: false,
    hidePrivate: true,
    hideWatchers: true,
  },
  // See strings: timerLabels for labels
  defaultTimer: TimerOptions = {
    secPerCard: 3.3,
    secOffset: -8,
    roundTo: 5,
    minSec: 5,
  },
  timerOptions: Array<Partial<TimerOptions> | null> = [
    null,
    { secPerCard: 1, minSec: 24 * 60 * 60 }, // Daily: 24 hours
    { secPerCard: 40, minSec: 120 }, // Zen: 600 sec / 15 cards
    { secPerCard: 30, minSec: 60 }, // Chill: 450 sec / 15 cards
    { secPerCard: 20, minSec: 30 }, // Relaxed: 300 sec / 15 cards
    { secPerCard: 10, minSec: 15 }, // Casual: 150 sec / 15 cards
    { secPerCard: 6.6, minSec: 10 }, // Slow: 90 sec / 15 cards
    {}, // Normal (Official rules): 40 sec / 15 cards
    { secPerCard: 2.6 }, // Fast: 30 sec / 15 cards
    { secPerCard: 1.9, minSec: 3 }, // Speed: 20 sec / 15 cards
  ],
  // !! If you update the above table, set this to the index of the official rules in timerOptions !! //
  officialRulesIdx = 7, // Fixes timer to match official rules on this timerOptions index (Force pick 4 = 25 sec)
  // Rotisserie: seconds per pick, indexed by Game.timerBase (See strings: rotoTimerText for labels)
  rotoTimerSeconds = [0, 30, 60, 120, 300, 900, 3600, 24 * 60 * 60],
  // Rotisserie: pick clock (seconds) in "autopick" mode (+1s server grace = ~2s)
  rotoAutopickSeconds = 1,
  // Rotisserie: the server picks this long past a deadline
  rotoGraceSeconds = 1,
  // Rotisserie: how long past the deadline an autopick can still replace a server guess
  rotoLatePickSeconds = 5;

// Setup validation

export const setupLimits = {
    name: { minLength: 1, maxLength: 22 },
    players: { min: 1, max: 12 },
    timer: { min: 0, max: timerOptions.length - 1 },
    rotoTimer: { min: 0, max: rotoTimerSeconds.length - 1 },
    packs: { min: 1, max: 5 },
    packSize: { min: 1, max: 20 },
    pickCount: { min: 1, max: 100 },
    boosterCode: { min: 5, max: 30 },
    cubeSize: { max: 720 * 4 },
    rotoSize: { max: 6000 },
  },
  setupDefaults: GameOptions = Object.freeze({
    type: "Cube",
    name: "",
    players: "8",
    timer: "0",
    packs: "3",
    packSize: "15",
    packList: ["KLD:draft", "KLD:draft", "AER:draft"],
    basics: true,
    pickCount: "45",
    pickTimer: "0",
  }),
  fileSettings = {
    id: "cubeFile",
    type: "text/plain",
    maxSize: 10 * 1024 * 1024 /* = 10 MB */,
  },
  urlLimits = { minLength: 9, maxLength: 9 };

// UI Tweaks

export const redTimerSeconds = 10;

const meldDirection: { [setCode: string]: Direction } = {
  EMN: Direction.W,
  PEMN: Direction.W,
  V17: Direction.W,
  BRO: Direction.E,
  PBRO: Direction.E,
};

export const layoutDirection: {
  [layout in Layout]?: (
    card: CardFull,
    showImages: boolean,
  ) => Direction | undefined;
} = {
  /* Rotate otherFace */
  flip: () => Direction.S,
  split: () => Direction.E,
  aftermath: () => Direction.W,
  meld: ({ setCode }, showImages) =>
    showImages && setCode ? meldDirection[setCode] : undefined,
};

export const typeDirection: { [type: string]: Direction } = {
  /* Rotate main face */
  Battle: Direction.E,
};

export const reversibleLayouts: Layout[] = [
  "meld",
  "modal_dfc",
  "transform",
]; /* Flip card over */

export const hideBoosterNames: BoosterType[] = ["default", "draft"];

export const skipBoosterTypes: BoosterType[] = [];

// Advanced Tweaks + Debug Settings

export const logFetchOptions = { minSize: 100, maxSize: 500, debounceMs: 350 };

export const dynamicScrollOptions = {
  threshold: 1,
  rootMargin: "450px 0px 450px 0px",
}; // See Intersection API documentation

export const CUBE_LIST_END = /^\s*#?\s*(?:side|maybe)\s*board/i; // don't look at cards below this line

export const retryDefaults: RetryOptions = {
  maxRetries: 10,
  delay: 10,
  errCodes: ["P2034"],
  logRetry: console.warn,
}; // delay10/max10 = max delay 5sec

export const refreshOnRefocusDelay = 3 * 60 * 1000;

export const hoverAfterClickDelay = 4 * 1000; // How long to wait after clicking before allowing hovering on/off

export const rotoLimits = { maxQueue: 100, maxBackups: 5 };

export const MAX_GAME_CONN = 20;

export const SOCKET_PATH = "/api/socket";

export const debugSockets = false;

export const clientErrorsInConsole = true;

export const enableDropping = true;

export const logSheetNames = false;

export const serverSideImageOptimize = false;

// Actual constants (DON'T CHANGE!)

export const BOT = "___BOT___";

export const ALL_WATCHERS = "__ALL__";

export const AUTOMATED = "__AUTO__";

export const watcherActions: LogAction[] = ["join", "leave", "ban", "unban"];
