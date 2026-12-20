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
import type { RotoPick } from "types/roto";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RotoTabs } from "types/roto";
import { useTimer } from "components/base/libs/hooks";
import useNotification from "components/base/libs/notifications";
import { packSort, sortKeys } from "components/base/services/cardSort.services";
import { getRotoState, getPicksUntil } from "../shared/roto.utils";
import { getTurnSummary } from "./turn.utils";
import {
  defaultPoolFilters,
  filterPool,
  type PoolFilters,
} from "./Pool/pool.utils";
import { redTimerSeconds } from "assets/constants";

/** Cards shown per page of the pool grid (each is an image). */
export const POOL_PAGE_SIZE = 60;
const PICK_COOLDOWN_MS = 500;
const DBL_CLICK_MS = 500;
const noop = () => {};

export type RotoControllerArgs = {
  game: Game;
  player: Omit<PlayerFull, "timer">;
  players: BasicPlayer[];
  packs: PackFull[];
  picks: RotoPick[];
  clock: RotoClockState | null;
  loadingPack: boolean;
  pickCard: PickCard;
  swapCard: SwapCard;
  notify: AlertsReturn["newToast"];
};

export default function useRotoController({
  game,
  player,
  players,
  packs,
  picks,
  clock,
  loadingPack,
  pickCard,
  swapCard,
  notify,
}: RotoControllerArgs) {
  const [selectedTab, selectTab] = useState<RotoTabs>(RotoTabs.pool);
  const [cardOptions, setCardOptions] = useState<CardOptions>({
    width: "",
    showArt: true,
    sort: undefined,
  });
  const [filters, updateFilters] = useState<PoolFilters>(defaultPoolFilters);
  const [visibleCount, setVisibleCount] = useState(POOL_PAGE_SIZE);
  const [selectedId, setSelectedId] = useState<GameCard["id"]>();

  // -- Draft state -- \\
  const state = useMemo(() => getRotoState(players, game), [players, game]);
  const current = state.currentIdx >= 0 ? players[state.currentIdx] : undefined;
  const isMyTurn = !!current && current.id === player.id;
  const myIdx = players.findIndex(({ id }) => id === player.id);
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
    () => sorted.slice(0, visibleCount),
    [sorted, visibleCount],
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

  const setFilters = useCallback((next: Partial<PoolFilters>) => {
    updateFilters((prev) => ({ ...prev, ...next }));
    setVisibleCount(POOL_PAGE_SIZE);
  }, []);
  const showMore = useCallback(
    () => setVisibleCount((count) => count + POOL_PAGE_SIZE),
    [],
  );

  // -- Picking -- \\
  const selected = useMemo(
    () => pool.find(({ id, playerId }) => id === selectedId && !playerId),
    [pool, selectedId],
  );
  const canPick =
    isMyTurn && !!selected && !paused && !loadingPack && !state.ended;

  const nextPickAllowed = useRef(0);
  const lastClick = useRef(-1);

  const clickPick = useCallback(() => {
    if (!selected)
      return notify({ message: "Select a card to pick.", theme: "error" });
    if (!isMyTurn)
      return notify({ message: "It's not your turn yet.", theme: "info" });
    if (nextPickAllowed.current > Date.now()) return;
    nextPickAllowed.current = Date.now() + PICK_COOLDOWN_MS;

    pickCard(selected.id);
    setSelectedId(undefined);
  }, [selected, isMyTurn, pickCard, notify]);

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
  const countdown = useTimer(
    deadline,
    game.pause,
    noop,
    isMyTurn ? redTimerSeconds : 0,
  );

  const { send } = useNotification();
  const wasMyTurn = useRef(false);
  useEffect(() => {
    if (isMyTurn && !wasMyTurn.current) {
      notify({ message: "You're on the clock!", theme: "info" });
      if (typeof document !== "undefined" && document.hidden)
        send("It's your turn to pick!");
    }
    wasMyTurn.current = isMyTurn;
  }, [isMyTurn, notify, send]);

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
    pickInfo,
    selectedId: selected?.id,
    canPick,
    clickPick,
    clickPoolCard,
    clickBoardCard,
    countdown,
    paused,
  };
}

export type RotoController = ReturnType<typeof useRotoController>;
export type PoolCard = GameCardFull;
