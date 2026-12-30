import type { Event, Server, Namespace, Socket } from "socket.io";
import type { Socket as Client } from "socket.io-client";
import type { GameCard, Pack } from "@prisma-gen/client";
import type {
  Game,
  LiveOptions,
  Player,
  PlayerStatus,
  BasicLands,
  Board,
  BanResponse,
} from "types/game";
import type { ViewEntryData } from "types/logs";
import type { AutopickOffReason, ClaimUpdate, QueueSlot } from "types/roto";

export interface GameServerToClient {
  updateGame: (options: LiveOptions) => void;
  updateRound: (round: Game["round"]) => void;
  updateTimer: (pauseTime?: Game["pause"]) => void;
  updatePick: (
    playerId: Player["id"],
    pick: Player["pick"],
    passingToId?: Player["id"],
  ) => void;
  updateName: (playerId: Player["id"], name: Player["name"]) => void;
  updateSlot: (playerId: Player["id"], sessionId: Player["sessionId"]) => void;
  updateWatchPw: (watchKey: Game["watchKey"]) => void;
  updateWatcher: (
    sessionId: NonNullable<Player["sessionId"]>,
    joined: boolean,
    name?: string,
  ) => void;
  updateBan: (banData: BanResponse) => void;
  viewedCards: (sessionId: NonNullable<Player["sessionId"]>) => void;
  updateUndo: (playerId: Player["id"], pick: number) => void;
  // Rotisserie
  updateClaim: (claim: ClaimUpdate) => void;
  requestPick: (
    playerId: Player["id"],
    n: number,
    callback: (gameCardId?: GameCard["id"] | null) => void,
  ) => void;
  updateOrder: (playerIds: Player["id"][]) => void;
  updateAutopick: (
    playerId: Player["id"],
    enabled: boolean,
    reason?: AutopickOffReason,
  ) => void;
  errorMsg: (message: string) => void; // Custom error
  error: (message: string) => void; // Sockets error
}

export interface GameClientToServer {
  setOptions: (
    gameId: Game["id"],
    options: LiveOptions,
    newHost?: Player["id"],
  ) => void;
  nextRound: (gameId: Game["id"], round: Game["round"]) => void;
  pauseTimer: (gameId: Game["id"], resume: boolean) => void;
  setName: (
    playerId: Player["id"],
    name: Player["name"],
    byHost: boolean,
  ) => void;
  pickCard: (
    playerId: Player["id"],
    gameCardOrPack: GameCard["id"] | Pack["index"],
    callback: (pick?: Player["pick"]) => void,
  ) => void;
  setStatus: (
    playerId: Player["id"],
    status: PlayerStatus,
    byHost: boolean,
    callback: (player?: Player) => void,
  ) => void;
  setWatchPw: (gameId: Game["id"], password: string | null) => void;
  watcherLogin: (
    gameId: Game["id"],
    sessionId: NonNullable<Player["sessionId"]>,
    password: string | null,
    callback: (success: boolean, reason?: string) => void,
  ) => void;
  dropWatcher: (
    gameId: Game["id"],
    sessionId: NonNullable<Player["sessionId"]>,
    byHost?: boolean,
  ) => void;
  banSession: (
    gameId: Game["id"],
    sessionId: Player["sessionId"] | null,
    unban: boolean,
    playerId?: Player["id"] | null,
  ) => void;
  viewCards: (
    gameId: Game["id"],
    sessionId: NonNullable<Player["sessionId"]>,
    playerId: Player["id"],
    cards: ViewEntryData,
    callback: (success: boolean, reason?: string) => void,
  ) => void;
  undoPick: (gameId: Game["id"], pick: number, playerId?: Player["id"]) => void;

  // Rotisserie
  rotoPick: (
    playerId: Player["id"],
    gameCardId: GameCard["id"],
    n: number,
    callback: (pick?: Player["pick"]) => void,
  ) => void;
  setQueue: (
    playerId: Player["id"],
    slots: QueueSlot[],
    callback: (slots?: QueueSlot[]) => void,
  ) => void;
  setOrder: (gameId: Game["id"], playerIds: Player["id"][]) => void;
  setAutopick: (
    playerId: Player["id"],
    enabled: boolean,
    byHost?: boolean,
  ) => void;
  shuffleOrder: (gameId: Game["id"]) => void;
  /** n: the overall pick number the host meant (a pick already made is rejected) */
  forcePick: (gameId: Game["id"], n: number) => void;

  swapBoards: (
    gameCardId: GameCard["id"],
    toBoard: Board,
    callback: (
      gameCardId: GameCard["id"] | void,
      toBoard?: Board | void,
    ) => void,
  ) => void;
  setLands: (
    playerId: Player["id"],
    lands: BasicLands,
    callback: (lands: BasicLands | void) => void,
  ) => void;
}

export interface GameServerToServer {}

/** Set when a socket connects (see game.socket.ts) */
export interface GameSocketData {
  /** The game is a rotisserie draft */
  isRoto: boolean;
  /** The connected browser's session (null when signed out) */
  sessionId: string | null;
}

export type GameServer = Server<
  GameClientToServer,
  GameServerToClient,
  GameServerToServer,
  GameSocketData
>;
export type GameNamespace = Namespace<
  GameClientToServer,
  GameServerToClient,
  GameServerToServer,
  GameSocketData
>;
export type GameSocket = Socket<
  GameClientToServer,
  GameServerToClient,
  GameServerToServer,
  GameSocketData
>;
export type GameClient = Client<GameServerToClient, GameClientToServer>;

export type GameMiddleware = (
  ev: Event,
  next: (err?: Error) => void,
  socket: GameSocket,
  io: GameServer,
) => Promise<any>;
