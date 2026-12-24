import type {
  MouseEventHandler,
  PointerEventHandler,
  ReactNode,
} from "react";
import EyeIcon from "components/svgs/EyeIcon";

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

/** Shows the card where there's no preview panel: hover to peek, click to keep it up */
export const PreviewButton = ({
  active,
  className = "",
  onClick,
  onHover,
}: {
  active: boolean;
  className?: string;
  /** (Given the button, to place a preview beside it) */
  onClick: (button: HTMLElement) => void;
  onHover: (isHovered: boolean, button: HTMLElement) => void;
}) => (
  <button
    type="button"
    title="Preview card"
    aria-label="Preview card"
    aria-pressed={active}
    data-preview-button
    onClick={(ev) => onClick(ev.currentTarget)}
    onMouseEnter={(ev) => onHover(true, ev.currentTarget)}
    onMouseLeave={(ev) => onHover(false, ev.currentTarget)}
    className={`btn btn-ghost btn-xs join-item px-2 ${active ? "btn-active" : ""} ${className}`}
  >
    <EyeIcon open={true} className="w-4 h-4 fill-current" />
  </button>
);
