import type { Ban } from "@prisma/client";
import type {
  Game,
  PackFull,
  ServerProps,
  Local,
  PlayerFull,
} from "types/game";
import type { ClaimUpdate, QueueSlot, RotoPick } from "types/roto";
import { useCallback, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import {
  spliceInPlace,
  updateArrayIdx,
} from "components/base/services/common.services";
import {
  gameIsPaused,
  getCanAdvance,
  getCurrentPack,
  getHolding,
  getPlayerIdx,
  getSlots,
} from "../../shared/game.utils";
import {
  playerIsBanned,
  sessionIsHost,
} from "components/game/shared/player.utils";
import {
  claimForPlayers,
  claimForSelf,
  claimInPicks,
  claimInPool,
  getRotoHolding,
  isRoto,
  removeSatisfiedSlots,
  reorderPlayers,
  selectNewerClaims,
  toClientDeadline,
} from "../../shared/roto.utils";
import { reloadData } from "../basic.controller";
import { useTimerStore } from "components/base/libs/hooks";
import { AlertsReturn } from "components/base/common/Alerts/alerts.hook";
import { shareWatch } from "assets/constants";

/** How long a queue save may stay unacknowledged before reloads override the screen again */
const QUEUE_SAVE_GRACE_MS = 10_000;

const isWatchRegex = RegExp(`^${shareWatch.url("")}[a-zA-Z0-9_-]+$`);

export default function useLocalController(
  props: ServerProps,
  newError: AlertsReturn["newError"],
  notify: AlertsReturn["newToast"],
) {
  const router = useRouter();
  const isWatchPage = isWatchRegex.test(router.asPath);

  const [loadingAll, setLoadingAll] = useState(1);
  const [loadingPack, setLoadingPack] = useState(1);

  const [game, updateGame] = useState(props.options);
  const [player, updatePlayer] = useState<
    Omit<PlayerFull, "timer"> | undefined
  >(props.player || undefined);
  const [packs, updatePacks] = useState(props.packs || []);
  const [players, updatePlayers] = useState(props.players || []);
  const [slots, updateSlots] = useState(getSlots(props.players));
  const [pack, updatePack] = useState<PackFull>();
  const [maxPackSize, updatePackSize] = useState(props.packSize ?? 0);
  const [hasJoined, setJoined] = useState(props.hasJoined ?? false);
  const [hasViewed, setViewed] = useState(props.hasViewed ?? false);

  // Rotisserie: ordered picks + the running pick clock (client clock, ms)
  const [picks, updatePicks] = useState<RotoPick[]>(props.picks ?? []);
  const [clock, setClock] = useState<RotoClockState | null>(
    props.clock
      ? {
          playerId: props.clock.playerId,
          at: toClientDeadline(props.clock.timer, props.now),
        }
      : null,
  );
  // Rotisserie: the signed-in player's private pick queue
  const [queue, setQueue] = useState<QueueSlot[]>(props.queue ?? []);
  // Unacknowledged queue saves (a reload mustn't roll back an edit still being saved)
  const queueSync = useRef({ pending: 0, since: 0 });
  /** Call when a queue save is sent; call the returned function when it's answered. */
  const startQueueSave = useCallback(() => {
    const sync = queueSync.current;
    if (!sync.pending++) sync.since = Date.now();
    return () => {
      sync.pending = Math.max(0, sync.pending - 1);
    };
  }, []);
  const packsRef = useRef(packs);
  packsRef.current = packs;
  const selfIdRef = useRef(player?.id);
  selfIdRef.current = player?.id;
  const claimLog = useRef<ClaimUpdate[]>([]);

  const { timer, startTimer, resetTimer, storeTimer } = useTimerStore(
    props.player?.timer,
    props.now,
  );

  const isHost = sessionIsHost(game, props.sessionId);
  const isBanned = playerIsBanned(game, props.sessionId);
  const holding = isRoto(game)
    ? getRotoHolding(players, game as Game)
    : getHolding(players, maxPackSize, game);
  const canAdvance = isHost && getCanAdvance(game, players, holding);
  const playerIdx = useMemo(
    () => getPlayerIdx(players, player),
    [player, players],
  );

  // Rotisserie: apply a claim (someone's pick) to the local copy of the draft
  const applyClaim = useCallback((claim: ClaimUpdate) => {
    updatePicks((list) => claimInPicks(list, claim));
    updatePacks((list) => claimInPool(list, claim));
    updatePlayers((list) => claimForPlayers(list, claim));
    updatePlayer((p) =>
      claimForSelf(
        p,
        packsRef.current.flatMap(({ cards }) => cards),
        claim,
      ),
    );
    updateGame((g) => g && { ...g, round: claim.round });
    // The server drops every queue slot a pick satisfies
    setQueue((slots) =>
      claim.playerId === selfIdRef.current
        ? removeSatisfiedSlots(slots, claim.gameCardId)
        : slots,
    );
    setClock(
      claim.nextPlayerId
        ? {
            playerId: claim.nextPlayerId,
            at: toClientDeadline(claim.timer, claim.now),
          }
        : null,
    );
  }, []);

  const setAutopick: Local.SetAutopick = useCallback((playerId, enabled) => {
    updatePlayers((list) =>
      updateArrayIdx(
        list,
        ({ id }) => id === playerId,
        (p) => ({ ...p, autopick: enabled }),
      ),
    );
    updatePlayer((p) => (p?.id === playerId ? { ...p, autopick: enabled } : p));
  }, []);

  const reorderSeats: Local.ReorderPlayers = useCallback(
    (playerIds) => updatePlayers((list) => reorderPlayers(list, playerIds)),
    [],
  );

  const claimCard: Local.ClaimCard = useCallback(
    (claim) => {
      claimLog.current = [...claimLog.current, claim].slice(-100);
      applyClaim(claim);
    },
    [applyClaim],
  );

  const updateLocal = useCallback(
    (data: ServerProps) => {
      if (data.error) throw new Error(`Cannot update data: ${data.error}`);

      // Rotisserie has one shared pool, not packs passed around the table
      const rotoData = isRoto(data.options);
      const newPack = rotoData ? undefined : getCurrentPack(data);
      if (
        newPack &&
        data.player?.pick &&
        data.player.pick <= (data.packSize ?? 0)
      )
        storeTimer(data.player?.timer, data.now);
      else resetTimer();

      if (gameIsPaused(data.options) && data.now)
        data.options.pause += Date.now() - data.now;

      updateGame(data.options);
      updatePacks(data.packs || []);
      updatePackSize(data.packSize || 0);
      updatePlayers(data.players || []);
      updateSlots(getSlots(data.players));
      updatePack(newPack);
      updatePlayer(data.player || undefined);
      setJoined(data.hasJoined ?? false);
      setViewed(data.hasViewed ?? false);
      const { pending, since } = queueSync.current;
      if (!pending || Date.now() - since > QUEUE_SAVE_GRACE_MS)
        setQueue(data.queue ?? []);

      if (rotoData) {
        const latestPicks = data.picks ?? [];
        updatePicks(latestPicks);
        setClock(
          data.clock
            ? {
                playerId: data.clock.playerId,
                at: toClientDeadline(data.clock.timer, data.now),
              }
            : null,
        );
        // Claims that arrived while this snapshot was loading aren't in it.
        // (Replaying them must see the pool just loaded, not last render's.)
        packsRef.current = data.packs || [];
        claimLog.current = selectNewerClaims(claimLog.current, latestPicks);
        claimLog.current.forEach(applyClaim);
      }
    },
    [storeTimer, resetTimer, applyClaim],
  );

  const reload = useCallback(() => {
    setLoadingAll((v) => v + 1);
    reloadData(game?.url, updateLocal, newError).finally(() =>
      setLoadingAll((v) => v && v - 1),
    );
  }, [game?.url, updateLocal, newError]);

  const nextRound: Local.NextRound = useCallback(
    (round) => {
      updateGame((g) => g && { ...g, round });
      updatePlayers((list) => list.map((p) => ({ ...p, pick: 1 })));
      updatePlayer((p) => p && { ...p, pick: 1 });
      updatePack(undefined);
      isHost && setLoadingPack((v) => v && v - 1);
    },
    [isHost],
  );

  const pauseGame: Local.PauseGame = useCallback(
    (pause) => {
      if (pause) updateGame((g) => g && { ...g, pause });
      isHost && setLoadingAll((v) => v && v - 1);
    },
    [isHost],
  );

  const renamePlayer: Local.RenamePlayer = useCallback(
    (playerId, name) => {
      if (playerId === player?.id) updatePlayer((p) => p && { ...p, name });
      updatePlayers(
        (list) =>
          list &&
          updateArrayIdx(
            list,
            ({ id }) => id === playerId,
            (p) => ({ ...p, name }),
          ),
      );
    },
    [player?.id],
  );

  const pickCard: Local.PickCard = useCallback(
    (playerId, pick, passingToId) => {
      updatePlayers((list) =>
        updateArrayIdx(
          list,
          ({ id }) => id === playerId,
          (p) => ({ ...p, pick }),
        ),
      );

      if (playerId === player?.id) {
        updatePack(undefined);
        resetTimer();
      }

      if (passingToId && player?.id === passingToId)
        updatePack((pack) => {
          if (!pack) reloadData(game?.url, updateLocal, newError);
          return pack;
        });
    },
    [game?.url, player?.id, updateLocal, resetTimer, newError],
  );

  const swapCard: Local.SwapCard = useCallback((pickedCardId, board) => {
    updatePlayer(
      (p) =>
        p && {
          ...p,
          cards: updateArrayIdx(
            p.cards,
            ({ id }) => id === pickedCardId,
            (c) => ({ ...c, board }),
          ),
        },
    );
  }, []);

  const setLands: Local.SetLands = useCallback((basics) => {
    updatePlayer((p) => p && { ...p, basics });
  }, []);

  const setStatus: Local.SetStatus = useCallback(
    (playerId, sessionId, join, name) => {
      if (!playerId)
        return updateGame((game) =>
          !game || !("watchers" in game) || !game.watchers || !sessionId
            ? game
            : {
                ...game,
                watchers: join
                  ? game.watchers.concat({ sessionId, name: name || null })
                  : game.watchers.filter(
                      ({ sessionId: session }) => session !== sessionId,
                    ),
              },
        );

      updateSlots((s) =>
        join ? spliceInPlace(s, (pid) => pid === playerId) : s.concat(playerId),
      );
      updatePlayers(
        (list) =>
          list &&
          updateArrayIdx(
            list,
            ({ id }) => id === playerId,
            (p) => ({ ...p, sessionId: join ? sessionId : null }),
          ),
      );
      updatePlayer((p) =>
        p?.id !== playerId
          ? p
          : !join || !sessionId
            ? undefined
            : { ...p, sessionId },
      );

      if (sessionId === props.sessionId) setJoined(true);
      if (!join) setLoadingAll((v) => v && v - 1);
    },
    [props.sessionId],
  );

  const banSession: Local.BanSession = useCallback(
    ({ unban, ...data }) => {
      if (!unban && data.sessionId)
        setStatus(data.playerId, data.sessionId, false);

      updateGame((game) => {
        if (!game) return game;

        if ("banned" in game)
          return {
            ...game,
            banned: !unban
              ? (game.banned || []).concat(data as Ban)
              : (game.banned || []).filter(
                  ({ sessionId }) => sessionId !== (data.sessionId || null),
                ),
          };
        return {
          ...game,
          locked: !unban,
          isBanned: props.sessionId === data.sessionId ? !unban : game.isBanned,
        };
      });
      if (props.sessionId === data.sessionId) reload();
    },
    [props.sessionId, reload, setStatus],
  );

  return {
    loadingPack,
    setLoadingPack,
    loadingAll,
    setLoadingAll,
    updatePlayer,
    updateGame,
    updateLocal,
    game,
    player,
    players,
    playerIdx,
    maxPackSize,
    holding,
    pack,
    packs,
    slots,
    timer,
    isHost,
    canAdvance,
    isBanned,
    isWatchPage,
    hasJoined,
    hasViewed,
    picks,
    clock,
    queue,
    setQueue,
    startQueueSave,
    claimCard,
    reorderSeats,
    setAutopick,
    sessionId: props.sessionId,
    renamePlayer,
    nextRound,
    pauseGame,
    pickCard,
    swapCard,
    setLands,
    setStatus,
    banSession,
    setJoined,
    setViewed,
    startTimer,
    reload,
  };
}

export type LocalController = ReturnType<typeof useLocalController>;

export type RotoClockState = { playerId: string | null; at?: number };
