import type { GameCard } from "@prisma/client";
import type { AlertsReturn } from "components/base/common/Alerts/alerts.hook";
import type { MouseEvent } from "react";
import type { BasicPlayer, PickCard, SwapCard, Board } from "types/game";
import type { QueueSlot } from "types/roto";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { RotoTabs } from "types/roto";
import useNotification from "components/base/libs/notifications";
import { useTabController } from "../GameBody/pick.controller";
import useCardClick from "../shared/cardClick.hook";
import { resolveQueue } from "../shared/roto.utils";
import usePoolBoard, { type PoolBoardArgs } from "./pool.controller";
import { addBackup, addToQueue, isPrimary } from "./Queue/queue.utils";

const PICK_COOLDOWN_MS = 500;

type Args = Omit<PoolBoardArgs, "player" | "sort"> & {
  player: NonNullable<PoolBoardArgs["player"]>;
  queue: QueueSlot[];
  loadingPack: boolean;
  setQueue: (slots: QueueSlot[]) => void;
  pickCard: PickCard;
  swapCard: SwapCard;
  setAutopick: (playerId: BasicPlayer["id"], enabled: boolean) => void;
  notify: AlertsReturn["newToast"];
};

/** The signed-in player's side of a rotisserie draft: the pool board plus
 *  picking, the private queue, autopick mode and "on the clock" alerts. */
export default function useRotoController({
  queue,
  loadingPack,
  setQueue,
  pickCard,
  swapCard,
  setAutopick,
  notify,
  ...args
}: Args) {
  const { player } = args;
  const { selectedTab, selectTab, cardOptions, setCardOptions } =
    useTabController<RotoTabs>(RotoTabs.pool);
  const board = usePoolBoard({ ...args, sort: cardOptions.sort });
  const { selected, setSelectedId, isMyTurn, state, poolById } = board;

  // -- Picking -- \\
  const canAct = isMyTurn && !board.paused && !loadingPack && !state.ended;
  const canPick = canAct && !!selected;

  const nextPickAllowed = useRef(0);
  const makePick = useCallback(
    (cardId: GameCard["id"]) => {
      if (!isMyTurn)
        return notify({ message: "It's not your turn yet.", theme: "info" });
      if (nextPickAllowed.current > Date.now()) return;
      nextPickAllowed.current = Date.now() + PICK_COOLDOWN_MS;

      pickCard(cardId);
      setSelectedId((selectedId) =>
        selectedId === cardId ? undefined : selectedId,
      );
    },
    [isMyTurn, pickCard, notify, setSelectedId],
  );

  const clickPick = useCallback(() => {
    if (!selected)
      return notify({ message: "Select a card to pick.", theme: "error" });
    makePick(selected.id);
  }, [selected, makePick, notify]);

  const clickPoolCard = useCardClick(
    selected?.id,
    setSelectedId,
    useCallback(() => canAct && clickPick(), [canAct, clickPick]),
  );

  const clickBoardCard = useCallback(
    (cardBoard: Board) => (id: GameCard["id"], ev: MouseEvent) => {
      swapCard(id, cardBoard === "side" ? "main" : "side");
      ev.preventDefault();
    },
    [swapCard],
  );

  // -- Queue -- \\
  // (Until the pool has loaded, don't claim that everything is taken)
  const isTaken = useCallback(
    (cardId: string) => {
      if (!poolById.size) return false;
      const card = poolById.get(cardId);
      return !card || !!card.playerId;
    },
    [poolById],
  );
  const nextQueued = useMemo(
    () => resolveQueue(queue, isTaken),
    [queue, isTaken],
  );

  const queueSelected = useCallback(() => {
    if (!selected)
      return notify({ message: "Select a card to queue.", theme: "error" });
    const next = addToQueue(queue, selected.id);
    if (next === queue)
      return notify({
        message: isPrimary(queue, selected.id)
          ? "That card is already in your queue."
          : "Your queue is full.",
        theme: "info",
      });
    setQueue(next);
  }, [selected, queue, setQueue, notify]);

  const backupSelected = useCallback(
    (slotIdx: number) => {
      if (!selected)
        return notify({ message: "Select a card first.", theme: "error" });
      const next = addBackup(queue, slotIdx, selected.id);
      if (next === queue)
        return notify({
          message: "That pick already has that card or is out of backup spots.",
          theme: "info",
        });
      setQueue(next);
    },
    [selected, queue, setQueue, notify],
  );

  const pickFromQueue = useCallback(() => {
    if (!nextQueued)
      return notify({
        message: "Nothing in your queue is available.",
        theme: "info",
      });
    makePick(nextQueued.card);
  }, [nextQueued, makePick, notify]);

  // -- Turn alerts -- \\
  const { send } = useNotification();
  const wasMyTurn = useRef(false);
  useEffect(() => {
    if (isMyTurn && !wasMyTurn.current && !board.autopick) {
      notify({ message: "You're on the clock!", theme: "info" });
      if (typeof document !== "undefined" && document.hidden)
        send("It's your turn to pick!");
    }
    wasMyTurn.current = isMyTurn;
  }, [isMyTurn, board.autopick, notify, send]);

  const toggleAutopick = useCallback(
    (enabled: boolean) => setAutopick(player.id, enabled),
    [player.id, setAutopick],
  );

  return {
    ...board,
    selectedTab,
    selectTab,
    cardOptions,
    setCardOptions,
    canAct,
    canPick,
    clickPick,
    clickPoolCard,
    clickBoardCard,
    queueSelected,
    backupSelected,
    pickFromQueue,
    isTaken,
    nextQueuedCard: nextQueued?.card,
    backupTargets: queue.map(
      ({ card }) => poolById.get(card)?.card.name ?? "Card",
    ),
    toggleAutopick,
  };
}

export type RotoController = ReturnType<typeof useRotoController>;
