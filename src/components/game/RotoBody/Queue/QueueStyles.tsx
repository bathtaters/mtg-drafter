import type { MouseEventHandler, ReactNode } from "react";

export const QueueHelp = ({ children }: { children: ReactNode }) => (
  <p className="text-sm opacity-70 text-left px-1 pt-2 max-w-3xl">{children}</p>
);

export const QueueButton = ({
  label,
  disabled,
  primary,
  onClick,
}: {
  label: string;
  disabled?: boolean;
  primary?: boolean;
  onClick: MouseEventHandler;
}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={`btn btn-sm ${primary ? "btn-secondary" : "btn-outline btn-secondary"}`}
  >
    {label}
  </button>
);

export const QueueRowStyle = ({
  isBackup,
  isTaken,
  children,
}: {
  isBackup?: boolean;
  isTaken?: boolean;
  children: ReactNode;
}) => (
  <div
    className={`flex items-center gap-2 min-h-8 ${isBackup ? "pl-8 text-sm" : ""} ${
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
    className="btn btn-ghost btn-xs join-item px-2"
  >
    {label}
  </button>
);
