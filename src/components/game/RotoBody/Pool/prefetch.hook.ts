import type { GameCardFull } from "types/game";
import { useEffect } from "react";

const IN_FLIGHT = 4;

const whenIdle = (callback: () => void) => {
  if (typeof requestIdleCallback !== "function") {
    const timer = setTimeout(callback, 100);
    return () => clearTimeout(timer);
  }
  const handle = requestIdleCallback(callback);
  return () => cancelIdleCallback(handle);
};

/** Warm the browser's image cache with the cards being listed (available ones
 *  first), a few at a time while the browser is idle, so previews appear at once.
 *  The urls are the ones the card images use, so the cache serves them. */
export default function useArtPrefetch(cards: GameCardFull[], enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const urls = [
      ...new Set(
        [...cards]
          .sort((a, b) => +!!a.playerId - +!!b.playerId)
          .flatMap(({ card }) => (card.img ? [card.img] : [])),
      ),
    ];
    let next = 0;
    let stopped = false;
    const cancels = new Set<() => void>();

    const loadNext = () => {
      if (stopped || next >= urls.length) return;
      if (document.hidden) return void schedule(2000);
      const img = new Image();
      img.onload = img.onerror = () => schedule();
      img.src = urls[next++];
    };
    const schedule = (delay = 0) => {
      const cancel = delay
        ? (() => {
            const timer = setTimeout(() => run(), delay);
            return () => clearTimeout(timer);
          })()
        : whenIdle(() => run());
      const run = () => {
        cancels.delete(cancel);
        loadNext();
      };
      cancels.add(cancel);
    };

    for (let i = 0; i < IN_FLIGHT; i++) schedule();
    return () => {
      stopped = true; // (Images already loading finish, but start nothing new)
      cancels.forEach((cancel) => cancel());
    };
  }, [cards, enabled]);
}
