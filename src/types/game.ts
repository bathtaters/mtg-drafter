import type {
  Card,
  Game as DbGame,
  Pack,
  GameCard,
  Player as DbPlayer,
  Board,
  Color,
  LogEntry,
  LogAction,
  FaceInCard,
  Ban,
  Watcher,
} from "@prisma/client";
import type { SortKey } from "components/base/services/cardSort.services";
import type { Layout } from "./scryfall";
import type {
  AutopickOffReason,
  ClaimUpdate,
  QueueSlot,
  RotoClock,
  RotoPick,
} from "./roto";

// -- ENUMs -- \\

export type { Color, Rarity, Side, Board, LogAction } from "@prisma/client";

// Enums from Prisma
export const Boards: { [B in Board]: B } = { main: "main", side: "side" };
export const Colors: { [C in Color]: C } = {
  W: "W",
  U: "U",
  B: "B",
  R: "R",
  G: "G",
};
export const LogActions: { [A in LogAction]: A } = {
  pick: "pick",
  join: "join",
  leave: "leave",
  ban: "ban",
  unban: "unban",
  rename: "rename",
  pause: "pause",
  round: "round",
  settings: "settings",
  view: "view",
};

// App enums
export enum TabLabels {
  pack = "pack",
  main = "main",
  side = "side",
}
export enum WatcherTabs {
  log = "log",
  cards = "cards",
  join = "join",
}
export enum GameStatus {
  start = "start",
  active = "active",
  last = "last",
  end = "end",
}
export enum PlayerStatus {
  join = "join",
  leave = "leave",
  bot = "bot",
}
export enum Direction {
  N = "N",
  E = "E",
  S = "S",
  W = "W",
}

// -- DATABASE JSONs -- \\

export type BoardLands = Record<Lowercase<Color>, number>;
export type BasicLands = { [board in Board]: BoardLands } & { pack: never };

// -- RELATED/PARTIAL TYPES -- \\

export interface Player extends Omit<DbPlayer, "timer"> {
  timer: number | null;
  basics: BasicLands;
}
export type BasicPlayer = Pick<
  Player,
  "id" | "name" | "sessionId" | "pick" | "index" | "autopick"
>;
export type BasicWatcher = Pick<Watcher, "sessionId" | "name">;

export interface Game extends Omit<DbGame, "pause"> {
  pause: number | null;
  watchers: BasicWatcher[];
  banned: Ban[];
}
export type PartialGame = Pick<Game, "id" | "name" | "url" | "watchKey"> & {
  locked: boolean;
  isBanned: boolean;
};
export type ListedGame = Pick<Game, "id" | "name" | "url" | "hostId"> & {
  player?: Omit<BasicPlayer, "autopick">; // (Rotisserie-only setting)
};
export type LiveOptions = Partial<
  Pick<Game, "name" | "hostId" | "url" | "timerBase">
>;

export type CardStrict = Omit<Card, "layout"> & { layout: Layout | null };
export type CardFull = CardStrict & {
  otherFaces: Array<{ card: CardStrict; backImg: FaceInCard["backImg"] }>;
};
export type GameCardFull = GameCard & { card: CardFull };
export type GameCardPartial = GameCard & {
  card: Pick<Card, "name" | "scryfallId" | "img">;
};

export type PackMin = { cards: Pick<GameCard, "playerId">[] };
export type PackFull = Pack & { cards: GameCardFull[] };
export type PlayerFullTimer = Player & {
  cards: GameCardFull[];
  basics: BasicLands;
};
export type PlayerFull = Omit<PlayerFullTimer, "timer">;

export type BanResponse = Partial<Ban> & {
  playerId: string | null;
  unban: boolean;
};

// -- USER OPTIONS -- \\

export type CardOptions = { width: string; showArt: boolean; sort?: SortKey };
export type LogOptions = {
  hideHost: boolean;
  hidePrivate: boolean;
  hideWatchers: boolean;
};
export type TimerOptions = {
  secPerCard: number;
  secOffset?: number;
  roundTo?: number;
  minSec?: number;
  maxSec?: number;
};

// -- LOG TYPES -- \\

export type LogData<Action extends LogAction = LogAction> =
  Action extends "pick"
    ? `${string}:${string}`
    : Action extends "join"
      ? string
      : Action extends "leave"
        ? null
        : Action extends "rename"
          ? string
          : Action extends "round"
            ? `${number}` | "END"
            : Action extends "settings"
              ? string
              : null;

export interface LogEntryFull extends LogEntry {
  card: GameCardPartial | null;
  data: LogData;
}
export type LogFull = { log: LogEntryFull[]; offset?: number; total: number };
export type LogList = { [index: number]: LogEntryFull };
export type PickInfo = {
  [cardId: string]: { name?: string | null; pack?: number; pick?: number };
};

// -- API TYPES -- \\

export type GameHistoryServerSideProps = {
  games?: ListedGame[];
  error?: string;
};

export interface ServerSuccess {
  options: Game;
  players: BasicPlayer[];
  packs: PackFull[];
  packSize: number | null;
  player: PlayerFullTimer | null;
  queue?: QueueSlot[];
  picks?: RotoPick[];
  clock?: RotoClock | null;
  sessionId: string;
  hasJoined?: boolean;
  hasViewed?: boolean;
  now: number;
  error?: never;
}
export interface ServerUnreg {
  options: PartialGame;
  players: BasicPlayer[];
  packs?: never;
  packSize?: never;
  player?: never;
  queue?: never;
  picks?: never;
  clock?: never;
  sessionId: string;
  hasJoined?: boolean;
  hasViewed?: boolean;
  now?: never;
  error?: never;
}
export interface ServerFail {
  error: string;
  options?: PartialGame;
  players?: never;
  packs?: never;
  packSize?: never;
  player?: never;
  queue?: never;
  picks?: never;
  clock?: never;
  sessionId?: string;
  hasJoined?: never;
  hasViewed?: never;
  now?: never;
}
export type ServerProps = ServerSuccess | ServerFail | ServerUnreg;

export type GameProps = Omit<Required<ServerProps>, "error">;

export type LogAuthResponse = { success?: boolean; message?: string };

// -- FRONTEND TYPES -- \\

export namespace Local {
  export type ClaimCard = (claim: ClaimUpdate) => void;
  export type ReorderPlayers = (playerIds: Player["id"][]) => void;
  export type SetAutopick = (
    playerId: Player["id"],
    enabled: boolean,
    reason?: AutopickOffReason,
  ) => void;
  export type NextRound = (round: Game["round"]) => void;
  export type PauseGame = (pauseTime?: Game["pause"]) => void;
  export type RenamePlayer = (
    playerId: Player["id"],
    name: Player["name"],
  ) => void;
  export type PickCard = (
    playerId: Player["id"],
    pick: Player["pick"],
    passingToId?: Player["id"],
  ) => void;
  export type SwapCard = (gameCardId: GameCard["id"], board: Board) => void;
  export type SetLands = (basics: BasicLands) => void;
  export type SetStatus = (
    playerId: Player["id"] | null,
    sessionId: Player["sessionId"] | null,
    join: boolean,
    name?: string,
  ) => void;
  export type BanSession = (data: BanResponse) => void;
}

export namespace Socket {
  export type RenamePlayer = (
    name: Player["name"],
    playerId?: Player["id"],
    byHost?: boolean,
  ) => void;
  export type SetOptions = (options: LiveOptions) => void;
  export type NextRound = () => void;
  export type PauseGame = (resume?: boolean) => void;
  export type PickCard = (
    gameCardOrPack: GameCard["id"] | Pack["index"],
    /** Rotisserie: the overall pick number meant */
    roto?: { n: number },
  ) => void;
  export type SwapCard = (gameCardId: GameCard["id"], toBoard: Board) => void;
  export type SetLands = (lands: BasicLands) => void;
  export type SetQueue = (slots: QueueSlot[]) => void;
  export type SetOrder = (playerIds: Player["id"][]) => void;
  export type SetAutopick = (
    playerId: Player["id"],
    enabled: boolean,
    byHost?: boolean,
  ) => void;
  export type ShuffleOrder = () => void;
  export type ForcePick = (n: number) => void;
  export type SetStatus = (
    playerId: Player["id"],
    status?: PlayerStatus,
    byHost?: boolean,
  ) => void;
  export type SetWatchPw = (password: string | null) => Promise<void>;
  export type DropWatcher = (
    sessionId: NonNullable<Player["sessionId"]>,
  ) => void;
  export type BanSession = (
    sessionId: Player["sessionId"] | null,
    unban?: boolean,
    playerId?: Player["id"],
  ) => void;
}

// Aliases
export type RenamePlayer = Socket.RenamePlayer;
export type SetOptions = Socket.SetOptions;
export type NextRound = Socket.NextRound;
export type PauseGame = Socket.PauseGame;
export type PickCard = Socket.PickCard;
export type SwapCard = Socket.SwapCard;
export type SetLands = Socket.SetLands;
export type SetStatus = Socket.SetStatus;
export type SetWatchPw = Socket.SetWatchPw;
export type BanSession = Socket.BanSession;
