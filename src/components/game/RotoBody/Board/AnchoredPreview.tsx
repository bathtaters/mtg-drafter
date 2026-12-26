import type { CardOptions, GameCardFull } from "types/game";
import { useCallback, useLayoutEffect, useState } from "react";
import { PreviewCard } from "../RotoBodyStyles";

/** A card preview beside an element: above and to the left of it, unless it's
 *  in the top or left half of the screen (then below / to the right).
 *  It follows the element (re-measured on scroll, resize and every render). */
export default function AnchoredPreview({
  card,
  anchor,
  cardOptions,
}: {
  card?: GameCardFull;
  anchor?: HTMLElement;
  cardOptions: CardOptions;
}) {
  const [rect, setRect] = useState<DOMRect>();
  const place = useCallback(() => {
    const next = anchor?.getBoundingClientRect();
    setRect((prev) =>
      prev && next && prev.top === next.top && prev.left === next.left
        ? prev
        : next,
    );
  }, [anchor]);
  // (The board can shift under it without a scroll, e.g. as picks fill it)
  useLayoutEffect(place);
  useLayoutEffect(() => {
    if (!anchor) return;
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [anchor, place]);

  if (!card || !anchor?.isConnected || !rect) return null;
  const above = rect.top > window.innerHeight / 2;
  const left = rect.left > window.innerWidth / 2;
  return (
    <div
      className={`fixed z-40 pointer-events-none ${above ? "-translate-y-full" : ""} ${left ? "-translate-x-full" : ""}`}
      style={{
        top: above ? rect.top : rect.bottom,
        left: left ? rect.left : rect.right,
      }}
    >
      <PreviewCard card={card} cardOptions={cardOptions} />
    </div>
  );
}
