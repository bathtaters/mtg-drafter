import { useEffect, useState } from "react";
import type { BasicPlayer, Socket } from "types/game";
import { RowButton, RowButtons } from "../RotoBody/Queue/QueueStyles";
import { move } from "components/base/services/common.services";

type Props = {
  players: BasicPlayer[];
  setOrder: Socket.SetOrder;
  shuffleOrder: Socket.ShuffleOrder;
};

/** Rotisserie seat order (pick order of round 1), editable until the draft starts. */
export default function RotoOrderControls({
  players,
  setOrder,
  shuffleOrder,
}: Props) {
  const moveSeat = (idx: number, delta: number) =>
    setOrder(move(players.map(({ id }) => id), idx, delta));

  return (
    <div className="mb-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-medium">Seat order (first pick to last)</h4>
        <button
          type="button"
          className="btn btn-xs btn-outline btn-secondary"
          onClick={shuffleOrder}
        >
          Shuffle
        </button>
      </div>
      <ol className="mt-2 flex flex-col gap-1">
        {players.map(({ id, name }, idx) => (
          <li key={id} className="flex items-center gap-2 text-sm">
            <span className="w-5 text-right opacity-60">{idx + 1}</span>
            <span className="flex-grow truncate">
              {name || `Seat ${idx + 1}`}
            </span>
            <RowButtons>
              <RowButton
                label="↑"
                title={`Move ${name || `seat ${idx + 1}`} up`}
                disabled={idx === 0}
                onClick={() => moveSeat(idx, -1)}
              />
              <RowButton
                label="↓"
                title={`Move ${name || `seat ${idx + 1}`} down`}
                disabled={idx === players.length - 1}
                onClick={() => moveSeat(idx, 1)}
              />
            </RowButtons>
          </li>
        ))}
      </ol>
    </div>
  );
}

const CONFIRM_MS = 4000;

/** Makes pick #n for the player on the clock. Needs a second click to confirm,
 *  since it can't be undone (a confirm left over from an earlier pick doesn't count). */
export function ForcePickButton({
  name,
  n,
  forcePick,
}: {
  name: string;
  n: number;
  forcePick: Socket.ForcePick;
}) {
  const [confirmFor, setConfirmFor] = useState<number>();
  const confirming = confirmFor === n;

  useEffect(() => {
    if (!confirming) return;
    const timeout = setTimeout(() => setConfirmFor(undefined), CONFIRM_MS);
    return () => clearTimeout(timeout);
  }, [confirming]);

  return (
    <button
      type="button"
      className={`btn btn-sm btn-outline btn-warning mb-2 ${confirming ? "btn-active" : ""}`}
      onClick={() => {
        if (!confirming) return setConfirmFor(n);
        setConfirmFor(undefined);
        forcePick(n);
      }}
    >
      {confirming
        ? `Click again to pick for ${name}`
        : `Force pick for ${name}`}
    </button>
  );
}
