import type {
  MouseEventHandler,
  PointerEventHandler,
  ReactNode,
} from "react";

export const QueueButton = ({
  label,
  disabled,
  filled,
  onClick,
}: {
  label: string;
  disabled?: boolean;
  filled?: boolean;
  onClick: MouseEventHandler;
}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={`btn btn-sm ${filled ? "btn-secondary" : "btn-outline btn-secondary"}`}
  >
    {label}
  </button>
);

export const QueueRowStyle = ({
  isBackup,
  isTaken,
  onPointerEnter,
  children,
}: {
  isBackup?: boolean;
  isTaken?: boolean;
  onPointerEnter?: PointerEventHandler;
  children: ReactNode;
}) => (
  <div
    onPointerEnter={onPointerEnter}
    className={`flex items-center gap-1 sm:gap-2 min-h-7 ${isBackup ? "pl-4 sm:pl-8 text-sm" : ""} ${
      isTaken ? "opacity-50" : ""
    }`}
  >
    {children}
  </div>
);

export const RowButtons = ({ children }: { children: ReactNode }) => (
  <span className="join shrink-0" onClick={(ev) => ev.stopPropagation()}>
    {children}
  </span>
);

export const RowButton = ({
  label,
  title,
  disabled,
  onClick,
}: {
  label: string;
  title: string;
  disabled?: boolean;
  onClick: MouseEventHandler;
}) => (
  <button
    type="button"
    title={title}
    aria-label={title}
    disabled={disabled}
    onClick={onClick}
    className="btn btn-ghost btn-xs sm:btn-sm btn-square join-item text-sm"
  >
    {label}
  </button>
);
