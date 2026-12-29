import type { Game, Player } from "@prisma-gen/client";
import type { GameNamespace } from "backend/controllers/game.socket.d";
import prisma from "backend/libs/db";

/** The game URL a socket namespace belongs to. */
export const getNsUrl = (io: GameNamespace) => io.name.slice("/game/".length);

/** The game must exist in this namespace and the caller must be its host. */
export async function assertHost(
  io: GameNamespace,
  gameId: Game["id"],
  sessionId: Player["sessionId"],
) {
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    select: { url: true, hostId: true, round: true },
  });
  if (!game || game.url !== getNsUrl(io)) throw new Error("Game not found");
  if (!sessionId || game.hostId !== sessionId)
    throw new Error("Only the host can do that");
  return game;
}
