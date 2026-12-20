import { useEffect, useState } from "react";
import type { BasicPlayer, Socket } from "types/game";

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
  const move = (idx: number, delta: number) => {
    const ids = players.map(({ id }) => id);
    const to = idx + delta;
    if (to < 0 || to >= ids.length) return;
    [ids[idx], ids[to]] = [ids[to], ids[idx]];
    setOrder(ids);
  };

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
            <span className="join">
              <button
                type="button"
                className="btn btn-ghost btn-xs join-item px-2"
                aria-label={`Move ${name || `seat ${idx + 1}`} up`}
                disabled={idx === 0}
                onClick={() => move(idx, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-xs join-item px-2"
                aria-label={`Move ${name || `seat ${idx + 1}`} down`}
                disabled={idx === players.length - 1}
                onClick={() => move(idx, 1)}
              >
                ↓
              </button>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

const CONFIRM_MS = 4000;

/** Makes the pick for the player on the clock. Needs a second click to confirm,
 *  since it can't be undone. */
export function ForcePickButton({
  name,
  forcePick,
}: {
  name: string;
  forcePick: Socket.ForcePick;
}) {
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    const timeout = setTimeout(() => setConfirming(false), CONFIRM_MS);
    return () => clearTimeout(timeout);
  }, [confirming]);

  return (
    <button
      type="button"
      className={`btn btn-sm btn-outline btn-warning mb-2 ${confirming ? "btn-active" : ""}`}
      onClick={() => {
        if (!confirming) return setConfirming(true);
        setConfirming(false);
        forcePick();
      }}
    >
      {confirming
        ? `Click again to pick for ${name}`
        : `Force pick for ${name}`}
    </button>
  );
}
