import type { MouseEvent } from "react";
import type { GameCard } from "@prisma/client";
import type { AlertsReturn } from "components/base/common/Alerts/alerts.hook";
import type {
  CardOptions,
  Game,
  GameCardFull,
  PackFull,
  PickCard,
  PlayerFull,
  BasicPlayer,
  PickInfo,
  SwapCard,
  Board,
} from "types/game";
import type { RotoClockState } from "../index/services/local.controller";
import type { QueueSlot, RotoPick } from "types/roto";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RotoTabs } from "types/roto";
import { useTimer } from "components/base/libs/hooks";
import useNotification from "components/base/libs/notifications";
import { packSort, sortKeys } from "components/base/services/cardSort.services";
import {
  getRotoState,
  getPicksUntil,
  resolveQueue,
} from "../shared/roto.utils";
import { getTurnSummary } from "./turn.utils";
import {
  addBackup,
  addToQueue,
  isPrimary,
} from "./Queue/queue.utils";
import {
  countActiveFilters,
  defaultPoolFilters,
  filterPool,
  type PoolFilters,
} from "./Pool/pool.utils";
import { redTimerSeconds } from "assets/constants";

/** Cards shown per page of the pool (a grid card is an image, a list row is text). */
export const POOL_PAGE_SIZE = { grid: 60, list: 200 };
export type PoolView = keyof typeof POOL_PAGE_SIZE;
const PICK_COOLDOWN_MS = 500;
const DBL_CLICK_MS = 500;
const noop = () => {};

/** Everything except `game`, `players`, `packs`, `picks`, `clock` and `notify` is
 *  only needed by someone in a seat; spectators browse the draft read-only. */
export type RotoControllerArgs = {
  game: Game;
  player?: Omit<PlayerFull, "timer">;
  players: BasicPlayer[];
  packs: PackFull[];
  picks: RotoPick[];
  clock: RotoClockState | null;
  queue?: QueueSlot[];
  loadingPack?: boolean;
  setQueue?: (slots: QueueSlot[]) => void;
  pickCard?: PickCard;
  swapCard?: SwapCard;
  setAutopick?: (playerId: BasicPlayer["id"], enabled: boolean) => void;
  notify: AlertsReturn["newToast"];
};

const NO_QUEUE: QueueSlot[] = [];

export default function useRotoController({
  game,
  player,
  players,
  packs,
  picks,
  clock,
  queue = NO_QUEUE,
  loadingPack = false,
  setQueue = noop,
  pickCard = noop,
  swapCard = noop,
  setAutopick = noop,
  notify,
}: RotoControllerArgs) {
  const [selectedTab, selectTab] = useState<RotoTabs>(RotoTabs.pool);
  const [cardOptions, setCardOptions] = useState<CardOptions>({
    width: "",
    showArt: true,
    sort: undefined,
  });
  const [filters, updateFilters] = useState<PoolFilters>(defaultPoolFilters);
  const [view, updateView] = useState<PoolView>("list");
  const [pages, setPages] = useState(1);
  const [selectedId, setSelectedId] = useState<GameCard["id"]>();
  const [hoverId, setHoverId] = useState<GameCard["id"]>();
  const [filtersOpen, setFiltersOpen] = useState(false);

  // -- Draft state -- \\
  const state = useMemo(() => getRotoState(players, game), [players, game]);
  const current = state.currentIdx >= 0 ? players[state.currentIdx] : undefined;
  const isMyTurn = !!player && current?.id === player.id;
  const myIdx = players.findIndex(({ id }) => id === player?.id);
  const picksUntil = getPicksUntil(
    state,
    myIdx,
    players.length,
    game.roundCount,
  );
  const paused = !!game.pause;
  const turn = getTurnSummary(
    state,
    game.roundCount,
    current?.name,
    isMyTurn,
    picksUntil,
    !!current?.autopick,
  );

  // -- Pool -- \\
  const pool = useMemo(() => packs.flatMap(({ cards }) => cards), [packs]);
  const unclaimedCount = useMemo(
    () => pool.filter(({ playerId }) => !playerId).length,
    [pool],
  );
  const matching = useMemo(() => filterPool(pool, filters), [pool, filters]);
  const sorted = useMemo(
    () =>
      matching.toSorted((a, b) =>
        packSort[cardOptions.sort ?? sortKeys[0]](a.card, b.card),
      ),
    [matching, cardOptions.sort],
  );
  const visible = useMemo(
    () => sorted.slice(0, pages * POOL_PAGE_SIZE[view]),
    [sorted, pages, view],
  );

  const owners = useMemo(
    () => new Map(players.map(({ id, name }) => [id, name])),
    [players],
  );
  const pickInfo = useMemo(() => {
    const numbers = new Map(picks.map(({ cardId, n }) => [cardId, n]));
    return visible.reduce<PickInfo>((info, { id, playerId }) => {
      if (playerId)
        info[id] = { name: owners.get(playerId), pick: numbers.get(id) };
      return info;
    }, {});
  }, [visible, picks, owners]);

  // (The list/preview under the pointer is replaced by these, with no mouseleave)
  const setFilters = useCallback((next: Partial<PoolFilters>) => {
    updateFilters((prev) => ({ ...prev, ...next }));
    setPages(1);
    setHoverId(undefined);
  }, []);
  const clearFilters = useCallback(() => {
    updateFilters(defaultPoolFilters);
    setPages(1);
    setHoverId(undefined);
  }, []);
  const setView = useCallback((next: PoolView) => {
    updateView(next);
    setPages(1);
    setHoverId(undefined);
  }, []);
  const showMore = useCallback(() => setPages((count) => count + 1), []);

  // -- Picking -- \\
  const selected = useMemo(
    () => pool.find(({ id, playerId }) => id === selectedId && !playerId),
    [pool, selectedId],
  );
  const canPick =
    isMyTurn && !!selected && !paused && !loadingPack && !state.ended;

  const nextPickAllowed = useRef(0);
  const lastClick = useRef(-1);

  const makePick = useCallback(
    (cardId: GameCard["id"]) => {
      if (!isMyTurn)
        return notify({ message: "It's not your turn yet.", theme: "info" });
      if (nextPickAllowed.current > Date.now()) return;
      nextPickAllowed.current = Date.now() + PICK_COOLDOWN_MS;

      pickCard(cardId);
      setSelectedId((selected) => (selected === cardId ? undefined : selected));
    },
    [isMyTurn, pickCard, notify],
  );

  const clickPick = useCallback(() => {
    if (!selected)
      return notify({ message: "Select a card to pick.", theme: "error" });
    makePick(selected.id);
  }, [selected, makePick, notify]);

  // -- Queue -- \\
  const poolById = useMemo(
    () => new Map(pool.map((card) => [card.id, card])),
    [pool],
  );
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

  const clickPoolCard = useCallback(
    (id: GameCard["id"], ev: MouseEvent) => {
      ev.stopPropagation();
      if (
        ev.detail > 1 &&
        id === selectedId &&
        lastClick.current + DBL_CLICK_MS > ev.timeStamp &&
        isMyTurn &&
        !paused
      )
        return clickPick();
      if (id === selectedId) lastClick.current = ev.timeStamp;
      setSelectedId(id);
    },
    [selectedId, isMyTurn, paused, clickPick],
  );

  const clickBoardCard = useCallback(
    (board: Board) => (id: GameCard["id"], ev: MouseEvent) => {
      swapCard(id, board === "side" ? "main" : "side");
      ev.preventDefault();
    },
    [swapCard],
  );

  // -- Timer + turn alerts -- \\
  const deadline =
    clock && clock.playerId === current?.id ? clock.at : undefined;
  // In autopick mode the clock is only a couple of seconds: no warnings for it
  const isAuto = !!player?.autopick;
  const countdown = useTimer(
    deadline,
    game.pause,
    noop,
    isMyTurn && !isAuto ? redTimerSeconds : 0,
  );

  const { send } = useNotification();
  const wasMyTurn = useRef(false);
  useEffect(() => {
    if (isMyTurn && !wasMyTurn.current && !isAuto) {
      notify({ message: "You're on the clock!", theme: "info" });
      if (typeof document !== "undefined" && document.hidden)
        send("It's your turn to pick!");
    }
    wasMyTurn.current = isMyTurn;
  }, [isMyTurn, isAuto, notify, send]);

  const toggleAutopick = useCallback(
    (enabled: boolean) => player && setAutopick(player.id, enabled),
    [player, setAutopick],
  );

  return {
    selectedTab,
    selectTab,
    cardOptions,
    setCardOptions,
    state,
    turn,
    current,
    isMyTurn,
    pool,
    unclaimedCount,
    visible,
    matchingCount: matching.length,
    hasMore: visible.length < matching.length,
    remaining: matching.length - visible.length,
    showMore,
    filters,
    setFilters,
    clearFilters,
    activeFilters: countActiveFilters(filters),
    view,
    setView,
    setHoverId,
    filtersOpen,
    setFiltersOpen,
    previewCard: poolById.get(hoverId ?? "") ?? selected,
    pickInfo,
    selectedId: selected?.id,
    canPick,
    clickPick,
    queueSelected,
    backupSelected,
    pickFromQueue,
    poolById,
    owners,
    isTaken,
    nextQueuedCard: nextQueued?.card,
    canPickFromQueue:
      isMyTurn && !!nextQueued && !paused && !loadingPack && !state.ended,
    backupTargets: queue.map(
      ({ card }) => poolById.get(card)?.card.name ?? "Card",
    ),
    clickPoolCard,
    clickBoardCard,
    countdown,
    paused,
    autopick: isAuto,
    toggleAutopick,
  };
}

export type RotoController = ReturnType<typeof useRotoController>;
export type PoolCard = GameCardFull;
