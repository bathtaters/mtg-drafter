import type { MouseEventHandler, ReactNode } from "react";

export const QueueHelp = ({ children }: { children: ReactNode }) => (
  <p className="text-sm opacity-70 text-left px-1 pt-2 max-w-3xl">{children}</p>
);

export const QueueToolbar = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center justify-end gap-2">
    {children}
  </div>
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

export const QueueList = ({ children }: { children: ReactNode }) => (
  <ol className="flex flex-col gap-2 mt-4 text-left">{children}</ol>
);

export const QueueSlotStyle = ({ children }: { children: ReactNode }) => (
  <li className="rounded-lg bg-base-300/60 p-2 flex flex-col gap-1">
    {children}
  </li>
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

export const QueueIndex = ({ children }: { children: ReactNode }) => (
  <span className="w-6 text-right opacity-60 shrink-0">{children}</span>
);

export const QueueCardName = ({
  name,
  type,
  isTaken,
}: {
  name: ReactNode;
  type?: ReactNode;
  isTaken?: boolean;
}) => (
  <span className="flex-grow min-w-0 truncate">
    <span className={`font-medium ${isTaken ? "line-through" : ""}`}>
      {name}
    </span>
    {type && <span className="ml-2 text-xs opacity-60">{type}</span>}
  </span>
);

export const TakenBadge = ({ by }: { by?: ReactNode }) => (
  <span className="badge badge-ghost badge-sm shrink-0">
    {by ? `Taken by ${by}` : "Taken"}
  </span>
);

export const RowButtons = ({ children }: { children: ReactNode }) => (
  <span className="join shrink-0">{children}</span>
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

export const ManaCost = ({ html }: { html: string }) =>
  html ? (
    <span
      className="shrink-0 whitespace-nowrap"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  ) : null;

export const EmptyQueue = ({ children }: { children: ReactNode }) => (
  <div className="italic opacity-60 my-10 px-4">{children}</div>
);
