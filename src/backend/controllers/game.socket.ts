import type { GameServer } from "./game.socket.d";
import { getExisitingSessionId } from "../libs/auth";
import { metrics } from "../libs/metrics";
import { debugSockets, MAX_GAME_CONN } from "assets/constants";
import addGameListeners from "backend/services/game/game.sockets";
import addPlayerListeners from "backend/services/game/player.sockets";
import addRotoListeners from "backend/services/roto/roto.sockets";
import { getDraftType } from "backend/services/game/game.services";

const GAME_NSP = /^\/game\/[^/]+$/;

export default function gameSockets(io: GameServer) {
  const gameNsp = io.of(GAME_NSP);

  // Confirm game exists
  gameNsp.use(async (socket, next) => {
    let url = "<missing>";
    try {
      // socket.nsp.name = /game/<id>
      url = socket.nsp.name.slice("/game/".length);

      const type = await getDraftType(url); // (undefined = no such game)
      socket.data.isRoto = type === "rotisserie";
      next(type === undefined ? new Error(`Game not found: ${url}`) : undefined);
    } catch (err) {
      console.error("Error occurred while checking game existence:", err);
      next(new Error(`Failed connection to socket: ${url}`));
    }
  });

  // Initialize connection to sockets server
  gameNsp.on("connection", async (socket) => {
    const nsp = socket.nsp;

    metrics.socketTotal.inc({ namespace: "/game" });
    metrics.socketActive.inc({ namespace: "/game" });
    socket.on("disconnect", () => {
      metrics.socketActive.dec({ namespace: "/game" });
      if (debugSockets) console.debug("Socket closed at", nsp.name, socket.id);
    });

    socket.setMaxListeners(MAX_GAME_CONN);
    const currentSessionId = getExisitingSessionId(socket.request) ?? null;
    socket.data.sessionId = currentSessionId;

    addGameListeners(nsp, socket, currentSessionId);
    addPlayerListeners(nsp, socket, currentSessionId);
    addRotoListeners(nsp, socket, currentSessionId);

    if (debugSockets) {
      socket.use(async (ev, next) => {
        console.debug("RX Socket Event:", nsp.name, currentSessionId, ...ev);
        next();
      });

      console.debug("New Connection", nsp.name, currentSessionId);
    }
  });
}
