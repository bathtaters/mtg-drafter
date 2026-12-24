import type { RotoState } from "types/roto";

const onTheClock = (
  currentName: string | null | undefined,
  isMine: boolean,
  currentAutopick: boolean,
) =>
  (isMine ? "You're on the clock!" : `${currentName || "A player"} is on the clock`) +
  (currentAutopick ? " (autopick)" : "");

/** Status text for spectators (the strip above the cards). */
export function getTurnSummary(
  state: RotoState,
  roundCount: number,
  currentName: string | null | undefined,
  currentAutopick = false,
) {
  if (!state.started)
    return {
      title: "Waiting for the draft to start",
      detail: "Browse the pool in the meantime.",
    };
  if (state.ended)
    return { title: "Draft complete", detail: `${state.picksTotal} picks made` };

  return {
    title: onTheClock(currentName, false, currentAutopick),
    detail: `Round ${state.round} of ${roundCount} · Pick ${state.picksMade + 1} of ${state.picksTotal}`,
  };
}

/** Round + who's on the clock, on one line for the game header (empty before the start and after the end). */
export function getTurnLabel(
  state: RotoState,
  roundCount: number,
  currentName: string | null | undefined,
  isMine: boolean,
  currentAutopick = false,
) {
  if (!state.started || state.ended) return "";
  return `Round ${state.round}/${roundCount} · ${onTheClock(currentName, isMine, currentAutopick)}`;
}
