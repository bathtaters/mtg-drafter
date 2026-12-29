import { useEffect, useRef, useState } from "react";

/** "Backup for #N" (+ the card, shortened) plus a menu to back up a different queue entry */
export default function BackupSplitButton({
  targets,
  defaultIdx,
  disabled,
  onSelect,
}: {
  targets: string[];
  defaultIdx: number;
  disabled?: boolean;
  onSelect: (slotIdx: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const off = disabled || !targets.length;

  // Close the menu on a click elsewhere or Esc
  useEffect(() => {
    if (!open) return;
    const onClick = (ev: MouseEvent) =>
      !ref.current?.contains(ev.target as Node) && setOpen(false);
    const onKey = (ev: KeyboardEvent) => ev.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span className="join relative" ref={ref}>
      <button
        type="button"
        className="btn btn-primary btn-sm md:btn-md join-item flex-nowrap"
        title={
          targets.length
            ? `Add as a backup for #${defaultIdx + 1} ${targets[defaultIdx]}`
            : "Queue a pick first"
        }
        disabled={off}
        onClick={() => onSelect(defaultIdx)}
      >
        {targets.length ? (
          <>
            <span className="whitespace-nowrap">{`Backup for #${defaultIdx + 1}`}</span>
            <span className="max-w-32 truncate font-normal">
              {targets[defaultIdx]}
            </span>
          </>
        ) : (
          "Backup for…"
        )}
      </button>
      <button
        type="button"
        aria-label="Choose which queued pick to back up"
        aria-expanded={open && !off}
        className="btn btn-primary btn-sm md:btn-md join-item border-l border-primary-content/30 px-2"
        disabled={off}
        onClick={() => setOpen((isOpen) => !isOpen)}
      >
        ▾
      </button>
      {open && !off && (
        <ul className="absolute right-0 top-full mt-1 menu menu-sm z-40 w-64 max-h-64 overflow-y-auto flex-nowrap rounded-box bg-base-200 text-base-content shadow-sm">
          {targets.map((name, idx) => (
            <li key={idx}>
              <button
                type="button"
                className="truncate block text-left"
                onClick={() => {
                  onSelect(idx);
                  setOpen(false);
                }}
              >
                {`${idx + 1}. ${name}`}
              </button>
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}
