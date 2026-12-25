import type { GameCard } from "@prisma/client";
import type { AlertsReturn } from "components/base/common/Alerts/alerts.hook";
import type {
  BasicPlayer,
  PickCard,
  SwapCard,
} from "types/game";
import type { QueueSlot } from "types/roto";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RotoTabs } from "types/roto";
import useNotification from "components/base/libs/notifications";
import { useTabController } from "../GameBody/pick.controller";
import { gameIsEnded } from "../shared/game.utils";
import useCardClick, { useBoardClick } from "../shared/cardClick.hook";
import usePoolBoard, { type PoolBoardArgs } from "./pool.controller";
import {
  addBackup,
  addToQueue,
  indexQueue,
  isPrimary,
  toggleInQueue,
} from "./Queue/queue.utils";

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
    useTabController<RotoTabs>(
      gameIsEnded(args.game) ? RotoTabs.main : RotoTabs.pool,
    );
  // (Set below, once picking is set up)
  const timeUp = useRef(() => {});
  const onTimeUp = useCallback(() => timeUp.current(), []);
  const board = usePoolBoard({
    ...args,
    queue,
    sort: cardOptions.sort,
    onTimeUp,
  });
  const { selected, setSelectedId, isMyTurn, state, nextQueued } = board;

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

  // Like booster drafts: the selected card is picked before the server
  // guesses (when the clock runs out, or as the turn starts on autopick;
  // not on every click, so autopick never turns a click into a pick)
  const pickSelected = useCallback(() => {
    if (canAct && selected && !nextQueued) makePick(selected.id);
  }, [canAct, selected, nextQueued, makePick]);
  useEffect(() => {
    timeUp.current = pickSelected;
  }, [pickSelected]);
  useEffect(() => {
    if (canAct && board.autopick && !queue.length) timeUp.current();
  }, [canAct, board.autopick, queue.length]);

  const clickPick = useCallback(() => {
    if (!selected)
      return notify({ message: "Select a card to pick.", theme: "error" });
    makePick(selected.id);
  }, [selected, makePick, notify]);

  const clickBoardCard = useBoardClick(swapCard);

  // -- Queue -- \\
  const queuedAs = useMemo(() => indexQueue(queue), [queue]);

  // The queue entry picked in the queue panel (kept by its card, so it lets
  // go when the entry is picked, removed or promoted)
  const [slotCard, setSlotCard] = useState<GameCard["id"]>();
  const selectedSlot = queue.findIndex(({ card }) => card === slotCard);
  const selectSlot = useCallback(
    (slotIdx: number) =>
      setSlotCard((cur) =>
        queue[slotIdx]?.card === cur ? undefined : queue[slotIdx]?.card,
      ),
    [queue],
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

  /** Back up the given queue entry */
  const backupSelected = useCallback(
    (slotIdx: number) => {
      if (!selected)
        return notify({ message: "Select a card first.", theme: "error" });
      if (!queue[slotIdx])
        return notify({ message: "Queue a pick to back up first.", theme: "info" });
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

  // Double-click: pick the card on your turn, otherwise add it to / remove it from the queue
  const doubleClickCard = useCallback(
    (cardId: GameCard["id"]) => {
      if (isMyTurn) return canAct && makePick(cardId);
      const next = toggleInQueue(queue, cardId);
      if (next === queue)
        return notify({ message: "Your queue is full.", theme: "info" });
      setQueue(next);
    },
    [isMyTurn, canAct, makePick, queue, setQueue, notify],
  );
  // Same clicks as the booster pack: click selects, double-click acts on the selected card
  const clickPoolCard = useCardClick(
    selected?.id,
    setSelectedId,
    useCallback(
      () => selected && doubleClickCard(selected.id),
      [selected, doubleClickCard],
    ),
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
  // (Also when autopick switches itself off mid-turn)
  const needsMe = isMyTurn && !board.autopick;
  const neededMe = useRef(false);
  useEffect(() => {
    if (needsMe && !neededMe.current) {
      notify({ message: "You're on the clock!", theme: "info" });
      if (document.hidden)
        send("It's your turn to pick!");
    }
    neededMe.current = needsMe;
  }, [needsMe, notify, send]);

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
    queuedAs,
    selectedSlot,
    selectSlot,
    queueSelected,
    backupSelected,
    pickFromQueue,
    // Backups go to the entry picked in the queue, else the top one
    backupDefault: Math.max(selectedSlot, 0),
    backupTargets: queue.map(
      ({ card }) => board.poolById.get(card)?.card.name ?? "Card",
    ),
    toggleAutopick,
  };
}

export type RotoController = ReturnType<typeof useRotoController>;
