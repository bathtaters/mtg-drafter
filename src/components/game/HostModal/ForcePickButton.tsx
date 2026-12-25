import type { Socket } from "types/game";
import { useEffect, useState } from "react";

const CONFIRM_MS = 4000;

/** Makes pick #n for the player on the clock. Needs a second click to confirm,
 *  since it can't be undone (a confirm left over from an earlier pick doesn't count). */
export default function ForcePickButton({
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
