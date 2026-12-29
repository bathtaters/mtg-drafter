import type { GameCard } from "@prisma-gen/browser";
import type { RefObject } from "react";
import type { AlertsReturn } from "components/base/common/Alerts/alerts.hook";
import type { BasicPlayer, PickCard, SwapCard } from "types/game";
import type { PickAnswer, QueueSlot } from "types/roto";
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

/** Once the host ends the draft, only the deck and the picks are left to see */
const endedHiddenTabs = [RotoTabs.pool];

export type RotoArgs = Omit<PoolBoardArgs, "player" | "sort"> & {
  player: NonNullable<PoolBoardArgs["player"]>;
  queue: QueueSlot[];
  loadingPack: boolean;
  setQueue: (slots: QueueSlot[]) => void;
  pickCard: PickCard;
  swapCard: SwapCard;
  setAutopick: (playerId: BasicPlayer["id"], enabled: boolean) => void;
  notify: AlertsReturn["newToast"];
  /** Answers the server when this player's clock runs out */
  pickAnswerRef: RefObject<PickAnswer>;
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
  pickAnswerRef,
  ...args
}: RotoArgs) {
  const { player } = args;
  const ended = gameIsEnded(args.game);
  const { selectedTab, selectTab, cardOptions, setCardOptions } =
    useTabController<RotoTabs>(ended ? RotoTabs.main : RotoTabs.pool);

  useEffect(() => {
    if (ended && endedHiddenTabs.includes(selectedTab))
      selectTab(RotoTabs.main);
  }, [ended, selectedTab, selectTab]);

  const board = usePoolBoard({ ...args, queue, sort: cardOptions.sort });
  const { selected, setSelectedId, isMyTurn, state, nextQueued } = board;

  // -- Picking -- \\
  // The last pick sent, and the last pick the server asked about
  const sentPick = useRef<{ n: number; cardId: GameCard["id"] }>(undefined);
  const answeredN = useRef(0);
  const [askedN, setAskedN] = useState(0);
  // Out of time by the local clock, or the server asking what to pick.
  const timeUp = board.timeUp || askedN === state.picksMade + 1;

  const canAct =
    isMyTurn && !board.paused && !loadingPack && !state.ended && !timeUp;
  const canPick = canAct && !!selected;

  const nextPickAllowed = useRef(0);
  const makePick = useCallback(
    (cardId: GameCard["id"]) => {
      const n = state.picksMade + 1;
      if (!isMyTurn || nextPickAllowed.current > Date.now()) return;
      // (Already answered for this pick: the server is making it)
      if (answeredN.current === n) return;
      nextPickAllowed.current = Date.now() + PICK_COOLDOWN_MS;

      // (The pick number keeps a late pick from taking the next turn)
      sentPick.current = { n, cardId };
      pickCard(cardId, { n });
      setSelectedId((selectedId) =>
        selectedId === cardId ? undefined : selectedId,
      );
    },
    [isMyTurn, state.picksMade, pickCard, setSelectedId],
  );

  // When the clock runs out the server asks what to pick
  const answer: PickAnswer = useCallback(
    (n) => {
      answeredN.current = n;
      setAskedN(n);
      if (sentPick.current?.n === n) return sentPick.current.cardId;
      return nextQueued?.card ?? selected?.id;
    },
    [nextQueued, selected],
  );
  useEffect(() => {
    pickAnswerRef.current = answer;
  }, [pickAnswerRef, answer]);

  // (The pick, queue and backup buttons are disabled when they can't act)
  const clickPick = useCallback(
    () => selected && makePick(selected.id),
    [selected, makePick],
  );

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
    if (!selected) return;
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
      if (!selected || !queue[slotIdx]) return;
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
    doubleClickCard,
  );

  const pickFromQueue = useCallback(
    () => nextQueued && makePick(nextQueued.card),
    [nextQueued, makePick],
  );

  // -- Turn alerts -- \\
  const { send } = useNotification();
  // (Also when autopick switches itself off mid-turn)
  const needsMe = isMyTurn && !board.autopick;
  const neededMe = useRef(false);
  useEffect(() => {
    if (needsMe && !neededMe.current) {
      notify({ message: "You're on the clock!", theme: "info" });
      if (document.hidden) send("It's your turn to pick!");
    }
    neededMe.current = needsMe;
  }, [needsMe, notify, send]);

  const toggleAutopick = useCallback(
    (enabled: boolean) => setAutopick(player.id, enabled),
    [player.id, setAutopick],
  );

  return {
    ...board,
    timeUp,
    selectedTab,
    selectTab,
    hiddenTabs: ended ? endedHiddenTabs : undefined,
    cardOptions,
    setCardOptions,
    canAct,
    canPick,
    needsMe,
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
