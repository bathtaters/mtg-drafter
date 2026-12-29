import type { GameCard } from "@prisma-gen/browser";
import type {
  CardOptions,
  Game,
  PackFull,
  PlayerFull,
  BasicPlayer,
  PickInfo,
} from "types/game";
import type { QueueSlot, RotoClockState, RotoPick } from "types/roto";
import { useCallback, useMemo, useState } from "react";
import { useTimer } from "components/base/libs/hooks";
import { useLocalStorage } from "components/base/libs/storage";
import { packSort, sortKeys } from "components/base/services/cardSort.services";
import getAutopickCard from "components/base/services/autoPick.service";
import {
  getRotoState,
  isAutopicking,
  resolveQueue,
  slotCards,
} from "../shared/roto.utils";
import {
  countActiveFilters,
  defaultPoolFilters,
  filterPool,
  type PoolFilters,
} from "./Pool/pool.utils";
import useDismiss from "./dismiss.hook";
import { redTimerSeconds } from "assets/constants";

/** Cards shown per page of the pool (a grid card is an image, a list row is text). */
const POOL_PAGE_SIZE = { grid: 60, list: 200 };
export type PoolView = keyof typeof POOL_PAGE_SIZE;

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

  // -- Draft state -- \\
  const state = useMemo(() => getRotoState(players, game), [players, game]);
  const current = state.currentIdx >= 0 ? players[state.currentIdx] : undefined;
  const isMyTurn = !!player && current?.id === player.id;
  const paused = !!game.pause;

  // Autopick (and bot) turns only last a couple of seconds: no countdown for them
  const autopick = !!player?.autopick;
  const currentAutopicks = !!current && isAutopicking(current);
  const showClock =
    clock && clock.playerId === current?.id && !currentAutopicks;
  const countdown = useTimer(
    showClock ? clock.at : undefined,
    showClock ? clock.pausedAt : undefined,
    undefined,
    isMyTurn && !autopick ? redTimerSeconds : 0,
  );
  // The shown clock has run out (the server is making the pick)
  const timeUp = !!showClock && clock.at != null && countdown == null;
  // Your clock is in the red
  const lowOnTime =
    isMyTurn &&
    !autopick &&
    typeof countdown === "number" &&
    countdown < redTimerSeconds;

  // -- Pool -- \\
  const pool = useMemo(() => packs.flatMap(({ cards }) => cards), [packs]);
  const poolById = useMemo(
    () => new Map(pool.map((card) => [card.id, card])),
    [pool],
  );
  const unclaimed = useMemo(
    () => pool.filter(({ playerId }) => !playerId),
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
    if (!autopick && !filters.mine && !lowOnTime) return;
    const open = [...unclaimed].sort((a, b) => (a.id < b.id ? -1 : 1));
    return getAutopickCard({ cards: open } as PackFull, player.cards)?.id;
  }, [
    autopick,
    filters.mine,
    lowOnTime,
    unclaimed,
    state.started,
    state.ended,
    queue.length,
    player,
  ]);

  // The cards the "mine" filter shows besides the player's picks: their queue
  // (with backups), else autopick's guess
  const mine = useMemo(
    () =>
      player && {
        playerId: player.id,
        cardIds: new Set(queue.flatMap(slotCards).concat(autopickGuess ?? [])),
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

  const pickInfo = useMemo(() => {
    const owners = new Map(players.map(({ id, name }) => [id, name]));
    const numbers = new Map(picks.map(({ cardId, n }) => [cardId, n]));
    return pool.reduce<PickInfo>((info, { id, playerId }) => {
      if (playerId)
        info[id] = { name: owners.get(playerId), pick: numbers.get(id) };
      return info;
    }, {});
  }, [pool, picks, players]);

  // Changing what's listed also resets the page and the hover preview (which
  // would otherwise stay stuck on a row that is no longer under the pointer)
  const resetListing = useCallback(() => {
    setPages(1);
    setHoverId(undefined);
  }, []);
  const setFilters = useCallback(
    (next: Partial<PoolFilters>) => {
      updateFilters((prev) => ({ ...prev, ...next }));
      resetListing();
    },
    [resetListing],
  );
  const toggleHideTaken = useCallback(
    (hide: boolean) => {
      setHideTaken(hide);
      resetListing();
    },
    [setHideTaken, resetListing],
  );
  const clearFilters = useCallback(() => {
    updateFilters(defaultPoolFilters);
    resetListing();
  }, [resetListing]);
  const setView = useCallback(
    (next: PoolView) => {
      updateView(next);
      resetListing();
    },
    [updateView, resetListing],
  );
  const showMore = useCallback(() => setPages((count) => count + 1), []);

  const selectedCard = selectedId ? poolById.get(selectedId) : undefined;
  const selected = selectedCard?.playerId ? undefined : selectedCard;
  // Esc, or a click anywhere but a control, lets go of the selected card
  // (cards handle their own clicks; controls like Backup act on the selection)
  const deselect = useCallback(() => setSelectedId(undefined), []);
  useDismiss(!!selectedCard, deselect, controlSelector);

  // The card to be picked for you, and why it was picked.
  const autopickSource: "queue" | "selected" | "guess" | undefined =
    (!autopick && !lowOnTime) || !state.started || state.ended
      ? undefined
      : nextQueued
        ? "queue"
        : lowOnTime && selected
          ? "selected"
          : "guess";
  const autopickCardId =
    autopickSource === "queue"
      ? nextQueued?.card
      : autopickSource === "selected"
        ? selected?.id
        : autopickSource && autopickGuess;

  return {
    state,
    current,
    isMyTurn,
    paused,
    countdown,
    timeUp,
    autopick,
    pool,
    poolById,
    unclaimedCount: unclaimed.length,
    sorted,
    visible,
    showMore,
    filters,
    setFilters,
    clearFilters,
    hideTaken,
    setHideTaken: toggleHideTaken,
    activeFilters: countActiveFilters(filters),
    view,
    setView,
    pickInfo,
    isTaken,
    nextQueued,
    autopickCardId,
    autopickSource,
    selected,
    setSelectedId,
    setHoverId,
    setPeekId,
    // A selected card stays previewed (hovering doesn't move it, nor does
    // someone taking it); click again to release
    previewCard:
      poolById.get(peekId ?? "") ?? selectedCard ?? poolById.get(hoverId ?? ""),
  };
}

export type PoolBoard = ReturnType<typeof usePoolBoard>;
