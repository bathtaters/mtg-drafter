import type { ChangeEventHandler, MouseEventHandler, ReactNode } from "react";
import type { Color } from "types/game";

// -- STATUS STRIP -- \\

export const TurnStripStyle = ({
  title,
  detail,
  isMine,
  action,
}: {
  title: ReactNode;
  detail?: ReactNode;
  isMine?: boolean;
  /** Controls shown at the right of the strip (e.g. the autopick switch) */
  action?: ReactNode;
}) => (
  <div
    className={`w-full max-w-6xl m-auto mb-6 px-4 py-3 rounded-lg shadow-sm shadow-black flex items-center justify-between gap-4 ${
      isMine
        ? "bg-secondary text-secondary-content"
        : "bg-base-300 text-base-content"
    }`}
  >
    <div role="status" className="text-left min-w-0">
      <div className="font-serif text-xl md:text-2xl">{title}</div>
      {detail && <div className="text-sm opacity-80">{detail}</div>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

// -- POOL -- \\

export const PoolControls = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
    {children}
  </div>
);

export const PoolSearch = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (text: string) => void;
}) => (
  <input
    type="search"
    value={value}
    onChange={
      ((ev) =>
        onChange(ev.target.value)) as ChangeEventHandler<HTMLInputElement>
    }
    placeholder="Search name, type or text"
    aria-label="Search the pool"
    className="input input-bordered input-secondary input-sm w-full max-w-xs"
  />
);

export const HideTakenToggle = ({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (hide: boolean) => void;
}) => (
  <label className="label cursor-pointer gap-2 py-0">
    <span className="label-text">Hide taken</span>
    <input
      type="checkbox"
      className="toggle toggle-secondary toggle-sm"
      checked={value}
      onChange={(ev) => onChange(ev.target.checked)}
    />
  </label>
);

export const PoolActionButton = ({
  label,
  disabled,
  onClick,
}: {
  label: string;
  disabled?: boolean;
  onClick: MouseEventHandler;
}) => (
  <button
    type="button"
    className="btn btn-secondary btn-sm md:btn-md"
    disabled={disabled}
    onClick={onClick}
  >
    {label}
  </button>
);

export const BackupSelect = ({
  targets,
  disabled,
  onSelect,
}: {
  targets: string[];
  disabled?: boolean;
  onSelect: (slotIdx: number) => void;
}) => (
  <select
    aria-label="Add as a backup for a queued pick"
    className="select select-bordered select-secondary select-sm max-w-xs"
    value=""
    disabled={disabled || !targets.length}
    onChange={(ev) => ev.target.value !== "" && onSelect(+ev.target.value)}
  >
    <option value="" disabled>
      {targets.length ? "Backup for…" : "Backup for… (queue is empty)"}
    </option>
    {targets.map((name, idx) => (
      <option key={idx} value={idx}>
        {`${idx + 1}. ${name}`}
      </option>
    ))}
  </select>
);

export const ViewToggle = ({
  view,
  setView,
}: {
  view: "list" | "grid";
  setView: (view: "list" | "grid") => void;
}) => (
  <span className="join" role="group" aria-label="Pool view">
    {(["list", "grid"] as const).map((option) => (
      <button
        key={option}
        type="button"
        aria-pressed={view === option}
        onClick={() => setView(option)}
        className={`btn btn-sm join-item ${
          view === option ? "btn-secondary" : "btn-outline btn-secondary"
        }`}
      >
        {option === "list" ? "List" : "Grid"}
      </button>
    ))}
  </span>
);

export const ShowMoreButton = ({
  remaining,
  onClick,
}: {
  remaining: number;
  onClick: MouseEventHandler;
}) => (
  <div className="w-full text-center mt-6">
    <button
      type="button"
      className="btn btn-outline btn-secondary"
      onClick={onClick}
    >
      {`Show more (${remaining} left)`}
    </button>
  </div>
);

export const NoMatches = () => (
  <div className="italic opacity-60 my-12">No cards match.</div>
);

// -- DRAFT BOARD -- \\

export const BoardScroller = ({ children }: { children: ReactNode }) => (
  <div className="w-full overflow-x-auto pb-2">
    <table className="table table-xs md:table-sm min-w-max w-full text-left">
      {children}
    </table>
  </div>
);

export const SeatHeader = ({
  name,
  isMine,
  isCurrent,
  isSelected,
  onClick,
}: {
  name: ReactNode;
  isMine?: boolean;
  isCurrent?: boolean;
  isSelected?: boolean;
  onClick?: MouseEventHandler;
}) => (
  <th
    onClick={onClick}
    className={`min-w-28 max-w-40 truncate cursor-pointer select-none ${
      isCurrent ? "text-secondary" : ""
    } ${isSelected ? "underline" : ""}`}
    title={isCurrent ? "On the clock" : undefined}
  >
    {isCurrent && "⏱ "}
    {name}
    {isMine && " (you)"}
  </th>
);

export const RoundLabel = ({
  round,
  ascending,
}: {
  round: number;
  ascending: boolean;
}) => (
  <th className="whitespace-nowrap opacity-70 font-normal">
    {`R${round} ${ascending ? "→" : "←"}`}
  </th>
);

export const BoardCellStyle = ({
  bgdClass,
  isCurrent,
  isMine,
  title,
  onClick,
  children,
}: {
  bgdClass?: string;
  isCurrent?: boolean;
  isMine?: boolean;
  title?: string;
  onClick?: MouseEventHandler;
  children: ReactNode;
}) => (
  <td
    title={title}
    onClick={onClick}
    className={`align-top p-1 ${onClick ? "cursor-pointer" : ""}`}
  >
    <div
      className={`rounded px-1.5 py-1 min-h-10 text-xs md:text-sm leading-tight ${
        bgdClass
          ? `${bgdClass} text-ms`
          : "border border-dashed border-base-content/20"
      } ${isCurrent ? "ring-2 ring-secondary animate-pulse" : ""} ${
        isMine && !bgdClass ? "bg-primary/10" : ""
      }`}
    >
      {children}
    </div>
  </td>
);

export const PickNumber = ({ n }: { n: number }) => (
  <span className="opacity-50 mr-1">{`#${n}`}</span>
);

export const BoardSection = ({
  title,
  children,
}: {
  title: ReactNode;
  children: ReactNode;
}) => (
  <section className="mt-6">
    <h3 className="font-serif text-xl mb-3 text-secondary">{title}</h3>
    <div className="flex gap-4 flex-wrap justify-center">{children}</div>
  </section>
);

export type { Color };
