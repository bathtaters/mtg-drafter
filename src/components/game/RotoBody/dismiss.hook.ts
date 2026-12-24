import { useCallback, useEffect, useState } from "react";

/** While `active`, Esc (outside a text field) or a click outside the `keep`
 *  selector calls `close`; so does scrolling, with `onScroll`.
 *  `close` must be stable (e.g. from useCallback). */
export default function useDismiss(
  active: boolean,
  close: () => void,
  keep: string,
  onScroll = false,
) {
  useEffect(() => {
    if (!active) return;
    const onKey = (ev: KeyboardEvent) =>
      ev.key === "Escape" &&
      !(ev.target instanceof HTMLElement && ev.target.matches("input, select, textarea")) &&
      close();
    const onClick = ({ target }: MouseEvent) =>
      !(target instanceof Element && target.closest(keep)) && close();
    window.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    if (onScroll) window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
      window.removeEventListener("scroll", close, true);
    };
  }, [active, close, keep, onScroll]);
}

/** Eye buttons that preview a card: hovering one shows it, clicking keeps it up
 *  (until Esc, a click elsewhere, or with `closeOnScroll` scrolling). */
export function usePreviewLatch<T extends { id: string }>(closeOnScroll = false) {
  const [hovered, setHovered] = useState<T>();
  const [latched, setLatched] = useState<T>();
  const unlatch = useCallback(() => setLatched(undefined), []);
  useDismiss(!!latched, unlatch, "[data-preview-button]", closeOnScroll);

  return {
    shown: hovered ?? latched,
    isLatched: (id: string) => latched?.id === id,
    toggle: (peek: T) => {
      setHovered(undefined);
      setLatched((cur) => (cur?.id === peek.id ? undefined : peek));
    },
    hover: setHovered,
  };
}
