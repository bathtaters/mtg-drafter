import type { RotoState } from "types/roto";

export type TurnSummary = {
  /** Headline: who's on the clock */
  title: string;
  /** Secondary line: round / pick / when you're up */
  detail: string;
  /** The signed-in player is on the clock */
  isMine: boolean;
};

/** Status text for the strip above the cards.
 *  @param picksUntil Picks that must be made before the signed-in player's own
 *  pick, counting the one on the clock now (0 = my pick now, 1 = I'm next, -1 = none left) */
export function getTurnSummary(
  state: RotoState,
  roundCount: number,
  currentName: string | null | undefined,
  isMine: boolean,
  picksUntil: number,
  currentAutopick = false,
): TurnSummary {
  if (!state.started)
    return {
      title: "Waiting for the draft to start",
      detail: "Browse the pool and set up your queue in the meantime.",
      isMine: false,
    };
  if (state.ended)
    return {
      title: "Draft complete",
      detail: `${state.picksTotal} picks made`,
      isMine: false,
    };

  const progress = `Round ${state.round} of ${roundCount} · Pick ${state.picksMade + 1} of ${state.picksTotal}`;
  const until =
    isMine || picksUntil < 0
      ? ""
      : picksUntil === 1
        ? " · You're up next"
        : ` · ${picksUntil} picks until your turn`;

  const title = isMine
    ? "You're on the clock!"
    : `${currentName || "A player"} is on the clock`;

  return {
    title: currentAutopick ? `${title} (autopick)` : title,
    detail: progress + until,
    isMine,
  };
}

/** The status on one line for the game header (empty before the start and after the end). */
export function getTurnLabel(
  state: RotoState,
  roundCount: number,
  currentName: string | null | undefined,
  isMine: boolean,
  currentAutopick = false,
) {
  if (!state.started || state.ended) return "";
  const who = isMine
    ? "You're on the clock!"
    : `${currentName || "A player"} is on the clock`;
  return `Round ${state.round}/${roundCount} · Pick ${state.picksMade + 1}/${state.picksTotal} · ${who}${currentAutopick ? " (autopick)" : ""}`;
}
