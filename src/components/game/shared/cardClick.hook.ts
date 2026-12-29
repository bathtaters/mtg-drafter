import type { MouseEvent } from "react";
import type { GameCard } from "@prisma-gen/browser";
import type { Board } from "types/game";
import { useCallback, useRef } from "react";

const DBL_CLICK_DELAY = 500;

/** Click handler for cards that get selected, then picked by double-clicking. */
export default function useCardClick(
  selectedCard: GameCard["id"] | undefined,
  selectCard: (id: GameCard["id"]) => void,
  onDoubleClick: (id: GameCard["id"]) => void
) {
  const lastClick = useRef(-1);

  return useCallback(
    (id: GameCard["id"], ev: MouseEvent) => {
      ev.stopPropagation();
      if (
        ev.detail > 1 &&
        id === selectedCard &&
        lastClick.current + DBL_CLICK_DELAY > ev.timeStamp
      )
        return onDoubleClick(id);
      if (id === selectedCard) lastClick.current = ev.timeStamp;
      selectCard(id);
      ev.preventDefault();
    },
    [selectedCard, selectCard, onDoubleClick]
  );
}

/** Click handler for deck cards: moves the card to the other board. */
export const useBoardClick = (
  swapCard: (id: GameCard["id"], board: Board) => void
) =>
  useCallback(
    (board: Board) => (id: GameCard["id"], ev: MouseEvent) => {
      swapCard(id, board === "side" ? "main" : "side");
      ev.preventDefault();
    },
    [swapCard]
  );
