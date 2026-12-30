import type { ServerProps, ServerSuccess } from "types/game";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { fetcher } from "components/base/libs/fetch";
import useSocket from "components/base/libs/sockets";
import useAlerts, {
  AlertsReturn,
} from "components/base/common/Alerts/alerts.hook";
import { useFocusEffect } from "components/base/libs/hooks";
import useLocalController, {
  LocalController,
} from "./services/local.controller";
import { getGameListeners } from "./services/socket.controller";
import useGameLog from "components/game/GameLog/log.controller";
import { gameAPI, gameURL, socketEndpoint, INVALID_PATH } from "assets/urls";
import { refreshOnRefocusDelay } from "assets/constants";

export default function useBasicGameController(
  props: ServerProps,
  hostModal: boolean = false,
  setHostModal?: Dispatch<SetStateAction<boolean>>,
) {
  const url = props.options?.url;

  const [sidebarVisible, setSidebar] = useState(false);

  const { newError, newToast, clearError, ...alerts } = useAlerts();

  const local = useLocalController(props, newError, newToast);
  const { setLoadingAll, setLoadingPack, updateLocal } = local;
  const gameLog = useGameLog(url ?? INVALID_PATH, local.players);

  // Load gameLog when Host Modal is opened
  const setLogEnabled = gameLog.setEnabled;
  useEffect(() => {
    setLogEnabled(hostModal && local.isHost);
  }, [local.isHost, hostModal, setLogEnabled]);

  // Subscribe for game updates
  const loadGameListeners = useMemo(
    () =>
      getGameListeners(
        url,
        local.sessionId,
        local,
        newError,
        gameLog.fetch,
        setHostModal,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `local` is a new object each render; depend on the members getGameListeners reads
    [
      url,
      local.sessionId,
      local.updateLocal,
      local.updateGame,
      local.renamePlayer,
      local.nextRound,
      local.pauseGame,
      local.setViewed,
      local.pickCard,
      local.undoPick,
      local.setStatus,
      local.banSession,
      local.setAutopick,
      local.setLoadingAll,
      local.claimCard,
      local.pickAnswerRef,
      local.reorderSeats,
      newError,
      gameLog.fetch,
      setHostModal,
    ],
  );

  const handleSocketFail = useCallback(
    ({ message }: { message: string }) =>
      newError({ title: "Connection Error", message, button: "Refresh" }),
    [newError],
  );

  const socket = useSocket(
    gameURL(url ?? INVALID_PATH),
    socketEndpoint(url),
    loadGameListeners,
    handleSocketFail,
  );

  // Full resync of the game (Runs once per reconnection)
  useEffect(() => {
    if (!socket.connectionId) return;
    clearError();
    reloadData(url, updateLocal, newError).finally(() => {
      setLoadingAll(0);
      setLoadingPack(0);
    });
  }, [
    socket.connectionId,
    url,
    updateLocal,
    setLoadingAll,
    setLoadingPack,
    newError,
    clearError,
  ]);

  useFocusEffect(
    (focus) => {
      focus && reloadData(url, local.updateLocal, newError, socket.reconnect);
    },
    [url, local.updateLocal, newError, socket.reconnect],
    refreshOnRefocusDelay,
  );

  // For usePackViewer -- Set hasViewed state & refresh logs when viewing a pack
  const onPackView = useCallback(() => {
    local.setViewed(true);
    gameLog.fetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [local.setViewed, gameLog.fetch]);

  return {
    ...local,
    ...alerts,
    socket,
    onPackView,
    sidebarVisible,
    setSidebar,
    gameLog,
    newError,
    newToast,
    isConnected: socket.isConnected,
    reload: url ? local.reload : undefined,
  };
}

export type BasicController = ReturnType<typeof useBasicGameController>;

export async function reloadData(
  url: string | undefined,
  updateLocal: LocalController["updateLocal"],
  newError: AlertsReturn["newError"],
  reconnect?: () => Promise<void>,
) {
  try {
    if (!url) throw new Error("There is no game at this URL");
    const res = await fetcher<ServerSuccess>(gameAPI(url));
    if (res.status === 403 && res.data)
      true; // Don't throw error if user is banned
    else if (res.status !== 200 || !res.data || res.data?.error)
      throw new Error(`Cannot update data: HTTP error ${res.status}`);
    updateLocal(res.data);
    if (reconnect) reconnect();
  } catch (err: any) {
    newError({ message: err.message, title: "Data Error", button: "Refresh" });
  }
}
