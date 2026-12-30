import {
  type BasicPlayer,
  type Game,
  type Socket,
  PlayerStatus,
} from "types/game";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocalStorage } from "components/base/libs/storage";
import { debounce } from "components/base/services/common.services";
import { gameIsLocked, gameIsPaused } from "../shared/game.utils";
import { getSeatAtPick, seatName } from "../shared/roto.utils";
import type { AlertsReturn } from "components/base/common/Alerts/alerts.hook";
import {
  confirmText,
  hostPlayerTooltips,
  undoDisabledText,
} from "assets/strings";
import { BOT, shareWatch } from "assets/constants";

export default function useHostController(
  game: Partial<Game> | undefined,
  setOptions: Socket.SetOptions,
  banSession: Socket.BanSession,
  confirm: AlertsReturn["newConfirm"],
) {
  // Collapsing sections
  const [expanded, setExpanded] = useLocalStorage<number>("hostModalSection");
  const toggleExpand = useCallback(
    (index?: number) =>
      index
        ? () => setExpanded((value) => (value === index ? 0 : index))
        : () => setExpanded(0),
    [setExpanded],
  );

  // Change timer
  const timerBase = game?.timerBase || 0;
  const [timer, setTimer] = useState(timerBase);
  useEffect(() => {
    setTimer(timerBase);
  }, [timerBase]);

  const setOptionsDebounced = useMemo(
    () =>
      debounce<[number]>(
        (timerBase: number) => setOptions({ timerBase }),
        2500,
      ),
    [setOptions],
  );

  const updateTimer = useCallback(
    (value: string) => {
      const timer = +value;
      setTimer(timer);
      setOptionsDebounced(timer);
    },
    [setOptionsDebounced],
  );

  // Banning
  const banned = game?.banned || [];
  const locked = gameIsLocked(game?.id, banned);

  const lockGame = useCallback(
    (unlock?: boolean) => banSession(null, unlock),
    [banSession],
  );
  const banPlayer = useCallback(
    (sessionId?: string | null, unban?: boolean, playerId?: string) => {
      sessionId && banSession(sessionId, unban, playerId);
    },
    [banSession],
  );

  return {
    expanded,
    toggleExpand,
    timer,
    updateTimer,
    watchers: (game as Game)?.watchers,
    banned: banned.length > +locked ? banned : undefined,
    banPlayer,
    locked,
    lockGame,
    title: game?.name || "",
    setTitle: (name?: string) => name && setOptions({ name }),
    setHost: ((hostId, name) =>
      confirm({
        title: confirmText.host.title,
        confirmLabel: confirmText.host.title,
        message: confirmText.host.message(name || "this user"),
        onConfirm: () => setOptions({ hostId }),
      })) as SetHost,
    paused: gameIsPaused(game),
    copyProps: {
      ...shareWatch,
      url: game?.watchKey && game.url ? shareWatch.url(game.url) : undefined,
    },
  };
}

export function getPlayerButtonData(
  id: string,
  sessionId: string | null,
  isHost: boolean,
  setStatus?: Socket.SetStatus,
  setHost?: SetHost,
): PlayerButtonData {
  if (isHost) return { icon: "host" };
  if (sessionId === BOT) return { icon: "bot" };

  if (!sessionId)
    return {
      icon: "empty",
      tooltip: hostPlayerTooltips.setBot,
      action: setStatus
        ? () => setStatus(id, PlayerStatus.bot, true)
        : undefined,
    };

  return {
    icon: "player",
    tooltip: hostPlayerTooltips.setHost,
    action: setHost ? () => setHost(sessionId) : undefined,
  };
}

/** Rotisserie: a seat's autopick switch (bots always autopick) */
export function getAutopickButtonData(
  player: Pick<BasicPlayer, "id" | "sessionId" | "autopick">,
  setAutopick: Socket.SetAutopick,
): PlayerButtonData {
  if (player.sessionId === BOT)
    return {
      icon: "autopick",
      active: true,
      tooltip: hostPlayerTooltips.autopickBot,
    };

  return {
    icon: "autopick",
    active: !!player.autopick,
    tooltip: player.autopick
      ? hostPlayerTooltips.autopickOn
      : hostPlayerTooltips.autopickOff,
    action: player.sessionId
      ? () => setAutopick(player.id, !player.autopick, true)
      : undefined,
  };
}

export function getUndoData(
  game: Partial<Game> | undefined,
  players: BasicPlayer[],
  playerId: BasicPlayer["id"],
): UndoData {
  const idx = players.findIndex(({ id }) => id === playerId);
  if (idx < 0) return { disabled: "" };

  const { name, sessionId, pick } = players[idx];
  const seat = seatName(name, idx);
  if (sessionId === BOT) return { disabled: undoDisabledText.bot(seat) };

  const round = game?.round ?? 0;
  const active = round >= 1 && round <= (game?.roundCount ?? 0);
  if (!active || pick <= 1) return { disabled: undoDisabledText.none(seat) };
  return {
    message: confirmText.undo.booster(seat, round, pick - 1),
    pick: pick - 1,
  };
}

/** Rotisserie: the undo button (the last pick made by a person) */
export function getRotoUndoData(
  players: BasicPlayer[],
  picksMade: number,
): UndoData {
  for (let n = picksMade; n > 0; n--) {
    const idx = getSeatAtPick(n - 1, players.length);
    if (players[idx]?.sessionId === BOT) continue;
    return {
      message: confirmText.undo.roto(seatName(players[idx]?.name, idx), n),
      pick: picksMade,
    };
  }
  return { disabled: undoDisabledText.noPerson };
}

export type UndoData = { disabled?: string; message?: string; pick?: number };

export const confirmUndo = (
  confirm: AlertsReturn["newConfirm"],
  undoPick: Socket.UndoPick,
  { message, pick }: UndoData,
  playerId?: BasicPlayer["id"],
) =>
  pick == null
    ? undefined
    : () =>
        confirm({
          title: confirmText.undo.title,
          confirmLabel: confirmText.undo.title,
          message,
          onConfirm: () => undoPick(pick, playerId),
        });

export function getUndoButtonData(
  game: Partial<Game> | undefined,
  players: BasicPlayer[],
  playerId: BasicPlayer["id"],
  undoPick: Socket.UndoPick,
  confirm: AlertsReturn["newConfirm"],
): PlayerButtonData {
  const undo = getUndoData(game, players, playerId);
  return {
    icon: "undo",
    tooltip: undo.disabled ?? hostPlayerTooltips.undo,
    action: confirmUndo(confirm, undoPick, undo, playerId),
  };
}

export type IconType =
  | "host"
  | "empty"
  | "bot"
  | "player"
  | "kick"
  | "ban"
  | "unban"
  | "autopick"
  | "undo";
export type SetHost = (hostId: string, name?: string | null) => void;
export type PlayerButtonData = {
  icon: IconType;
  tooltip?: string;
  action?: () => void;
  /** Shown pressed (e.g. a mode that is on) */
  active?: boolean;
};
