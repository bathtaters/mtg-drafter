import type { MouseEvent } from "react";
import type { GameCard } from "@prisma/client";
import { useCallback, useRef } from "react";

const DBL_CLICK_DELAY = 500;

/** Click handler for cards that get selected, then picked by double-clicking.
 *  With `toggle`, a double-click works on any card and a single click on the
 *  selected card deselects it. */
export default function useCardClick(
  selectedCard: GameCard["id"] | undefined,
  selectCard: (id: GameCard["id"] | undefined) => void,
  onDoubleClick: (id: GameCard["id"]) => void,
  toggle = false
) {
  const lastClick = useRef({ id: "", at: -1 });

  return useCallback(
    (id: GameCard["id"], ev: MouseEvent) => {
      ev.stopPropagation();
      if (
        ev.detail > 1 &&
        (toggle || id === selectedCard) &&
        lastClick.current.id === id &&
        lastClick.current.at + DBL_CLICK_DELAY > ev.timeStamp
      ) {
        lastClick.current.at = -1;
        return onDoubleClick(id);
      }
      if (toggle || id === selectedCard)
        lastClick.current = { id, at: ev.timeStamp };
      selectCard(toggle && id === selectedCard ? undefined : id);
      ev.preventDefault();
    },
    [selectedCard, selectCard, onDoubleClick, toggle]
  );
}
