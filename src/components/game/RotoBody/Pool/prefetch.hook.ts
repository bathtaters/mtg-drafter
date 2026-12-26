import type { GameCardFull } from "types/game";
import { useEffect } from "react";

const IN_FLIGHT = 4;

// Art already fetched this visit (the list changes on every pick, filter and page)
const fetched = new Set<string>();

const whenIdle = (callback: () => void) => {
  if (typeof requestIdleCallback === "function") requestIdleCallback(callback);
  else setTimeout(callback, 100);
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
          .flatMap(({ card }) =>
            card.img && !fetched.has(card.img) ? [card.img] : [],
          ),
      ),
    ];
    let next = 0;
    let stopped = false;

    const loadNext = () => {
      if (stopped || next >= urls.length) return;
      if (document.hidden) return void schedule(2000);
      const url = urls[next++];
      const img = new Image();
      img.onload = () => {
        fetched.add(url);
        schedule();
      };
      img.onerror = () => schedule();
      img.src = url;
    };
    const schedule = (delay = 0) =>
      delay ? setTimeout(loadNext, delay) : whenIdle(loadNext);

    for (let i = 0; i < IN_FLIGHT; i++) schedule();
    return () => {
      stopped = true; // (Images already loading finish, but start nothing new)
    };
  }, [cards, enabled]);
}
