import { useEffect, useState } from "react";

const CONFIRM_MS = 4000;

/** Needs a second click to confirm (a confirm left over from an earlier
 *  `confirmKey` doesn't count). */
export default function ConfirmButton({
  confirmKey,
  label,
  confirmLabel,
  onConfirm,
  disabled = false,
  tooltip,
}: {
  confirmKey: string | number;
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
  tooltip?: string;
}) {
  const [confirmFor, setConfirmFor] = useState<string | number>();
  const confirming = confirmFor === confirmKey;

  useEffect(() => {
    if (!confirming) return;
    const timeout = setTimeout(() => setConfirmFor(undefined), CONFIRM_MS);
    return () => clearTimeout(timeout);
  }, [confirming]);

  const button = (
    <button
      type="button"
      disabled={disabled}
      className={`btn btn-sm btn-outline btn-warning w-full mb-2 ${confirming ? "btn-active" : ""}`}
      onClick={() => {
        if (!confirming) return setConfirmFor(confirmKey);
        setConfirmFor(undefined);
        onConfirm();
      }}
    >
      {confirming ? confirmLabel : label}
    </button>
  );
  return !tooltip ? (
    button
  ) : (
    <span data-tip={tooltip} className="tooltip tooltip-warning tooltip-top">
      {button}
    </span>
  );
}
