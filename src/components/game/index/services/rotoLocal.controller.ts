import type { Dispatch, SetStateAction } from "react";
import type {
  Local,
  PackFull,
  PlayerFull,
  ServerProps,
  BasicPlayer,
} from "types/game";
import type { ClaimUpdate, PickAnswer, QueueSlot, RotoPick } from "types/roto";
import { useCallback, useRef, useState } from "react";
import { updateArrayIdx } from "components/base/services/common.services";
import {
  claimForPlayers,
  claimForSelf,
  claimInPicks,
  claimInPool,
  isRoto,
  removePickedCard,
  reorderPlayers,
  selectNewerClaims,
  toClockState,
} from "../../shared/roto.utils";
import { AlertsReturn } from "components/base/common/Alerts/alerts.hook";

type SharedState = {
  packs: PackFull[];
  selfId?: string;
  updateGame: Dispatch<SetStateAction<ServerProps["options"]>>;
  updatePacks: Dispatch<SetStateAction<PackFull[]>>;
  updatePlayers: Dispatch<SetStateAction<BasicPlayer[]>>;
  updatePlayer: Dispatch<SetStateAction<Omit<PlayerFull, "timer"> | undefined>>;
};

/** Rotisserie's part of the local game state: the pick list, the running pick
 *  clock and the player's queue, kept in step with live claims. */
export default function useRotoLocal(
  props: ServerProps,
  notify: AlertsReturn["newToast"],
  {
    packs,
    selfId,
    updateGame,
    updatePacks,
    updatePlayers,
    updatePlayer,
  }: SharedState,
) {
  // Ordered picks + the running pick clock (client clock, ms)
  const [picks, updatePicks] = useState<RotoPick[]>(props.picks ?? []);
  const [clock, setClock] = useState(() =>
    toClockState(
      props.clock?.playerId,
      props.clock?.remaining,
      props.clock?.paused,
    ),
  );
  // The signed-in player's private pick queue
  const [queue, setQueue] = useState<QueueSlot[]>(props.queue ?? []);
  const packsRef = useRef(packs);
  packsRef.current = packs;
  const selfIdRef = useRef(selfId);
  selfIdRef.current = selfId;
  // What to pick when the server asks
  const pickAnswerRef = useRef<PickAnswer>(() => undefined);
  // Recent claims, replayed on top of a reload so a pick that happened while
  // the data was loading isn't missing from it
  const claimLog = useRef<ClaimUpdate[]>([]);

  // Apply a claim (someone's pick) to the local copy of the draft
  const applyClaim = useCallback(
    (claim: ClaimUpdate) => {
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
      // (The server applies the same rule to its copy)
      if (claim.playerId === selfIdRef.current) {
        const taken = new Set(
          packsRef.current.flatMap(({ cards }) =>
            cards.flatMap(({ id, playerId }) => (playerId ? [id] : [])),
          ),
        );
        setQueue((slots) =>
          removePickedCard(slots, claim.gameCardId, (id) => taken.has(id)),
        );
      }
      setClock(toClockState(claim.nextPlayerId, claim.remaining, claim.paused));
    },
    [updateGame, updatePacks, updatePlayers, updatePlayer],
  );

  const claimCard: Local.ClaimCard = useCallback(
    (claim) => {
      claimLog.current = [...claimLog.current, claim].slice(-100);
      applyClaim(claim);
    },
    [applyClaim],
  );

  // Picks from #n on were undone: don't replay them over the reload
  const dropClaims = useCallback((n: number) => {
    claimLog.current = claimLog.current.filter((claim) => claim.n < n);
  }, []);

  // The game was paused: stop the clock now
  const pauseClock = useCallback(
    () =>
      setClock((c) =>
        c && c.pausedAt == null ? { ...c, pausedAt: Date.now() } : c,
      ),
    [],
  );

  const setAutopick: Local.SetAutopick = useCallback(
    (playerId, enabled, reason) => {
      if (reason === "queueEmpty" && playerId === selfIdRef.current) {
        // Autopick ran out of queue and switched itself off (the server cleared the queue)
        setQueue([]);
        notify({
          message: "Your queue ran out, so autopick was turned off.",
          theme: "info",
        });
      }
      updatePlayers((list) =>
        updateArrayIdx(
          list,
          ({ id }) => id === playerId,
          (p) => ({ ...p, autopick: enabled }),
        ),
      );
      updatePlayer((p) =>
        p?.id === playerId ? { ...p, autopick: enabled } : p,
      );
    },
    [notify, updatePlayers, updatePlayer],
  );

  const reorderSeats: Local.ReorderPlayers = useCallback(
    (playerIds) => updatePlayers((list) => reorderPlayers(list, playerIds)),
    [updatePlayers],
  );

  /** Take in freshly loaded game data (after the shared state is set) */
  const loadRoto = useCallback(
    (data: ServerProps) => {
      setQueue(data.queue ?? []);
      if (!isRoto(data.options)) return;

      const latestPicks = data.picks ?? [];
      updatePicks(latestPicks);
      setClock(
        toClockState(
          data.clock?.playerId,
          data.clock?.remaining,
          data.clock?.paused,
        ),
      );
      // Claims that arrived while this snapshot was loading aren't in it.
      // (Replaying them must see the pool just loaded, not last render's.)
      packsRef.current = data.packs || [];
      claimLog.current = selectNewerClaims(claimLog.current, latestPicks);
      claimLog.current.forEach(applyClaim);
    },
    [applyClaim],
  );

  return {
    picks,
    clock,
    queue,
    setQueue,
    claimCard,
    dropClaims,
    pauseClock,
    pickAnswerRef,
    setAutopick,
    reorderSeats,
    loadRoto,
  };
}
