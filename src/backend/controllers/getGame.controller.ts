import type { ParsedUrlQuery } from "querystring";
import type {
  GetServerSidePropsContext,
  NextApiRequest,
  NextApiResponse,
} from "next";
import type { ServerProps, PlayerFullTimer, PackFull } from "types/game";
import type { QueueSlot } from "types/roto";
import {
  checkBan,
  getGame,
  getRoundPackSize,
} from "../services/game/game.services";
import { getPlayer } from "../services/game/player.services";
import {
  getRotoClock,
  getRotoPicks,
  getRotoPlayer,
} from "../services/roto/roto.services";
import { getHasJoined, getHasViewed } from "../services/game/log.services";
import {
  unregGameAdapter,
  canWatch,
  gameIsEnded,
} from "../utils/game/game.utils";
import { sessionIsHost } from "components/game/shared/player.utils";
import { isRoto } from "components/game/shared/roto.utils";
import { getCtxSessionId, getReqSessionId } from "../libs/auth";
import validation from "types/game.validation";

const NOTFOUND = "Unable to find game";

/** Rotisserie-only props: the running pick clock and (with the pool) the ordered picks. */
const getRotoExtras = async (
  game: Parameters<typeof getRotoClock>[0] & { id: string },
  players: Parameters<typeof getRotoClock>[1],
  includePicks: boolean
) => {
  const [clock, picks] = await Promise.all([
    getRotoClock(game, players),
    includePicks ? getRotoPicks(game.id) : undefined,
  ]);
  return { clock, ...(picks && { picks }) };
};

async function getGameProps(
  query: ParsedUrlQuery,
  sessionId: string,
  includePacks = true
): Promise<ServerProps> {
  let url: string, packSize: number;
  try {
    url = validation.url.parse(query.url);
  } catch (e) {
    return { error: NOTFOUND };
  }

  const game = await getGame(url, includePacks);
  if (!game) return { error: NOTFOUND };

  const isBanned = await checkBan(game.id, sessionId);
  if (isBanned)
    return { error: "", options: unregGameAdapter(game, sessionId), sessionId };

  const isRotoGame = isRoto(game);
  try {
    packSize = isRotoGame
      ? 0
      : await getRoundPackSize(
          game.id,
          game.round,
          game.roundCount,
          game.players.length
        );
  } catch (e: any) {
    return {
      error: `Server Error: ${e.message}`,
      options: unregGameAdapter(game, sessionId),
      sessionId,
    };
  }

  const { players, packs, ...options } = game;
  const now = Date.now();
  const { player, queue } = isRotoGame
    ? ((await getRotoPlayer(sessionId, players)) as {
        player: PlayerFullTimer | null;
        queue?: QueueSlot[];
      })
    : {
        player: (await getPlayer(
          sessionId,
          players,
          game,
          packSize,
          now
        )) as PlayerFullTimer | null, // Convert type JSON value -> BasicLands
        queue: undefined,
      };

  const isHostOrWatcher =
    sessionIsHost(options, sessionId) || canWatch(options, sessionId);
  if (includePacks && !isHostOrWatcher && !isRotoGame)
    (packs as PackFull[]).forEach((pack) => {
      pack.cards = pack.cards.filter(({ playerId }) => !playerId);
      // Only allow players to see unpicked cards
    });

  const response: ServerProps =
    player || isHostOrWatcher
      ? {
          options,
          players,
          player,
          sessionId,
          now,
          packSize,
          packs: (packs as PackFull[]) || [],
          ...(queue && { queue }),
          ...(isRotoGame && (await getRotoExtras(game, players, includePacks))),
        }
      : { options: unregGameAdapter(options, sessionId), players, sessionId };
  if (gameIsEnded(options)) return response;

  // Include additional data
  if (isHostOrWatcher)
    response.hasJoined = await getHasJoined(game.id, sessionId);
  if (!player) response.hasViewed = await getHasViewed(game.id, sessionId);
  return response;
}

export async function serverSideHandler(ctx: GetServerSidePropsContext) {
  return getGameProps(ctx.query, getCtxSessionId(ctx), false);
}

export async function apiHandler(
  req: NextApiRequest,
  res: NextApiResponse<ServerProps>
) {
  const props = await getGameProps(req.query, getReqSessionId(req, res), true);
  if (typeof props.error === "string") {
    if (props.error)
      console.error(
        "Game API Error -- game:",
        req.query.url,
        ", player:",
        getReqSessionId(req, res),
        "--",
        props.error
      );
    res
      .status(props.error === NOTFOUND ? 404 : !props.error ? 403 : 400)
      .json(props);
  } else {
    res.status(200).json(props);
  }
}
