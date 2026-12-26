import type { CSSProperties, ReactNode } from "react";
import { GAP_REM, ROUND_REM, TILE_REM } from "./pickBar.utils";

export const TrackStyle = ({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) => (
  <div className={`relative overflow-hidden flex-grow min-w-0 h-20 ${className}`}>
    {children}
  </div>
);

/** The picks in one row, slid so `offset` rem from its left edge is the middle of the bar
 *  (it starts at the bar's middle: a % in `translate` would be of the row's own width) */
export const TrackInner = ({
  offset,
  children,
}: {
  offset: number;
  children: ReactNode;
}) => (
  <div
    className="absolute top-0 left-1/2 h-full flex items-stretch transition-transform duration-700 motion-reduce:transition-none"
    style={
      {
        gap: `${GAP_REM}rem`,
        transform: `translateX(-${offset}rem)`,
      } as CSSProperties
    }
  >
    {children}
  </div>
);

/** "Round" down the side, one letter per line, and the round's number */
export const RoundMarkerStyle = ({ round }: { round: number }) => (
  <div
    style={{ width: `${ROUND_REM}rem` }}
    className="shrink-0 rounded bg-base-300 flex flex-col items-center justify-center text-[10px] leading-[1.1] uppercase opacity-80"
  >
    {[..."Round"].map((letter, idx) => (
      <span key={idx}>{letter}</span>
    ))}
    <span className="text-xs font-bold mt-1">{round}</span>
  </div>
);

export const TileStyle = ({ children }: { children: ReactNode }) => (
  <div style={{ width: `${TILE_REM}rem` }} className="shrink-0 h-full">
    {children}
  </div>
);
