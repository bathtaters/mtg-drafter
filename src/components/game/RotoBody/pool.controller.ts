import type { GameCard } from "@prisma/client";
import type {
  CardOptions,
  Game,
  PackFull,
  PlayerFull,
  BasicPlayer,
  PickInfo,
} from "types/game";
import type { QueueSlot, RotoClockState, RotoPick } from "types/roto";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTimer } from "components/base/libs/hooks";
import { useLocalStorage } from "components/base/libs/storage";
import { packSort, sortKeys } from "components/base/services/cardSort.services";
import getAutopickCard from "components/base/services/autoPick.service";
import {
  getRotoState,
  getPicksUntil,
  resolveQueue,
  slotCards,
} from "../shared/roto.utils";
import { getTurnSummary } from "./turn.utils";
import {
  countActiveFilters,
  defaultPoolFilters,
  filterPool,
  type PoolFilters,
} from "./Pool/pool.utils";
import { BOT, redTimerSeconds } from "assets/constants";

/** Cards shown per page of the pool (a grid card is an image, a list row is text). */
const POOL_PAGE_SIZE = { grid: 60, list: 200 };
type PoolView = keyof typeof POOL_PAGE_SIZE;

export type PoolBoardArgs = {
  game: Game;
  /** The signed-in player (spectators don't have one) */
  player?: Omit<PlayerFull, "timer">;
  players: BasicPlayer[];
  packs: PackFull[];
  picks: RotoPick[];
  clock: RotoClockState | null;
  sort: CardOptions["sort"];
  /** The signed-in player's queue */
  queue?: QueueSlot[];
};

const noQueue: QueueSlot[] = [];

const noop = () => {};

const controlSelector =
  "button, a, input, select, textarea, label, [role=button]";

/** What anyone watching a rotisserie draft sees: whose turn it is and the clock,
 *  plus the card pool (search, filters, paging) and who took what. */
export default function usePoolBoard({
  game,
  player,
  players,
  packs,
  picks,
  clock,
  sort,
  queue = noQueue,
}: PoolBoardArgs) {
  const [filters, updateFilters] = useState<PoolFilters>(defaultPoolFilters);
  // (Remembered between visits, like the card toolbar settings)
  const [hideTaken, setHideTaken] = useLocalStorage<boolean>("rotoHideTaken");
  const [view, updateView] = useLocalStorage<PoolView>("rotoPoolView");
  const [pages, setPages] = useState(1);
  const [selectedId, setSelectedId] = useState<GameCard["id"]>();
  const [hoverId, setHoverId] = useState<GameCard["id"]>();
  // A card shown in the preview over everything else (e.g. while hovering the autopick label)
  const [peekId, setPeekId] = useState<GameCard["id"]>();
  const [filtersOpen, setFiltersOpen] = useState(false);

  // -- Draft state -- \\
  const state = useMemo(() => getRotoState(players, game), [players, game]);
  const current = state.currentIdx >= 0 ? players[state.currentIdx] : undefined;
  const isMyTurn = !!player && current?.id === player.id;
  const paused = !!game.pause;
  const turn = getTurnSummary(
    state,
    game.roundCount,
    current?.name,
    isMyTurn,
    getPicksUntil(
      state,
      players.findIndex(({ id }) => id === player?.id),
      players.length,
      game.roundCount,
    ),
    !!current?.autopick,
  );

  // Autopick (and bot) turns only last a couple of seconds: no countdown for them
  const autopick = !!player?.autopick;
  const currentAutopicks = !!current?.autopick || current?.sessionId === BOT;
  const countdown = useTimer(
    clock && clock.playerId === current?.id && !currentAutopicks
      ? clock.at
      : undefined,
    game.pause,
    noop,
    isMyTurn && !autopick ? redTimerSeconds : 0,
  );

  // -- Pool -- \\
  const pool = useMemo(() => packs.flatMap(({ cards }) => cards), [packs]);
  const poolById = useMemo(
    () => new Map(pool.map((card) => [card.id, card])),
    [pool],
  );
  const unclaimedCount = useMemo(
    () => pool.filter(({ playerId }) => !playerId).length,
    [pool],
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

  // With an empty queue, autopick's best guess for your colors (the server
  // picks in the same id order for ties). Only worked out when it's shown.
  const autopickGuess = useMemo(() => {
    if (!player || !state.started || state.ended || queue.length) return;
    if (!autopick && !filters.mine) return;
    const open = pool
      .filter(({ playerId }) => !playerId)
      .sort((a, b) => (a.id < b.id ? -1 : 1));
    return getAutopickCard({ cards: open } as PackFull, player.cards)?.id;
  }, [
    autopick,
    filters.mine,
    pool,
    state.started,
    state.ended,
    queue.length,
    player,
  ]);
  // With autopick on: the card it will take (the queue's next, else the guess;
  // a queue with nothing left means autopick will switch itself off)
  const autopickCardId =
    !autopick || !state.started || state.ended
      ? undefined
      : (nextQueued?.card ?? autopickGuess);

  // The cards the "mine" filter shows besides the player's picks: their queue
  // (with backups), else autopick's guess
  const mine = useMemo(
    () =>
      player && {
        playerId: player.id,
        cardIds: new Set(
          queue.flatMap(slotCards).concat(autopickGuess ?? []),
        ),
      },
    [player, queue, autopickGuess],
  );

  const sorted = useMemo(
    () =>
      filterPool(pool, { ...filters, hideTaken }, mine).toSorted((a, b) =>
        packSort[sort ?? sortKeys[0]](a.card, b.card),
      ),
    [pool, filters, hideTaken, mine, sort],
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
    return pool.reduce<PickInfo>((info, { id, playerId }) => {
      if (playerId)
        info[id] = { name: owners.get(playerId), pick: numbers.get(id) };
      return info;
    }, {});
  }, [pool, picks, owners]);

  // Changing what's listed also resets the page and the hover preview (which
  // would otherwise stay stuck on a row that is no longer under the pointer)
  const setFilters = useCallback((next: Partial<PoolFilters>) => {
    updateFilters((prev) => ({ ...prev, ...next }));
    setPages(1);
    setHoverId(undefined);
  }, []);
  const toggleHideTaken = useCallback(
    (hide: boolean) => {
      setHideTaken(hide);
      setPages(1);
      setHoverId(undefined);
    },
    [setHideTaken],
  );
  const clearFilters = useCallback(() => {
    updateFilters(defaultPoolFilters);
    setPages(1);
    setHoverId(undefined);
  }, []);
  const setView = useCallback(
    (next: PoolView) => {
      updateView(next);
      setPages(1);
      setHoverId(undefined);
    },
    [updateView],
  );
  const showMore = useCallback(() => setPages((count) => count + 1), []);

  const selected = useMemo(
    () => pool.find(({ id, playerId }) => id === selectedId && !playerId),
    [pool, selectedId],
  );
  const deselect = useCallback(() => setSelectedId(undefined), []);
  // Esc, or a click anywhere but a control, lets go of the selected card
  // (cards handle their own clicks; controls like Backup act on the selection)
  useEffect(() => {
    if (!selected) return;
    const onKey = (ev: KeyboardEvent) =>
      ev.key === "Escape" &&
      !(ev.target instanceof HTMLElement && ev.target.matches("input, select")) &&
      deselect();
    const onClick = (ev: MouseEvent) =>
      !(ev.target instanceof Element && ev.target.closest(controlSelector)) &&
      deselect();
    window.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, [selected, deselect]);

  return {
    state,
    turn,
    current,
    isMyTurn,
    paused,
    countdown,
    autopick,
    pool,
    poolById,
    owners,
    unclaimedCount,
    sorted,
    visible,
    showMore,
    filters,
    setFilters,
    clearFilters,
    hideTaken,
    setHideTaken: toggleHideTaken,
    activeFilters: countActiveFilters(filters),
    filtersOpen,
    setFiltersOpen,
    view,
    setView,
    pickInfo,
    isTaken,
    nextQueued,
    autopickCardId,
    selected,
    setSelectedId,
    deselect,
    setHoverId,
    // A selected card stays previewed (hovering doesn't move it); click again to release
    setPeekId,
    previewCard:
      poolById.get(peekId ?? "") ?? selected ?? poolById.get(hoverId ?? ""),
  };
}

export type PoolBoard = ReturnType<typeof usePoolBoard>;
