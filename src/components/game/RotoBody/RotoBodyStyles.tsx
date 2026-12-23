import type { ChangeEventHandler, MouseEventHandler, ReactNode } from "react";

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
    <div className="text-left min-w-0">
      <div className="font-serif text-xl md:text-2xl">{title}</div>
      {detail && <div className="text-sm opacity-80">{detail}</div>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

// -- POOL -- \\

export const PoolControls = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2 pt-3">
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
    placeholder={`Search: words, "a phrase", t:creature, o:flying`}
    aria-label="Search the pool"
    className="input input-bordered input-secondary input-sm flex-grow max-w-sm"
  />
);

/** Picking is secondary-colored, queueing primary (the selection follows suit) */
export const PoolActionButton = ({
  label,
  disabled,
  queue,
  onClick,
}: {
  label: string;
  disabled?: boolean;
  queue?: boolean;
  onClick: MouseEventHandler;
}) => (
  <button
    type="button"
    className={`btn btn-sm md:btn-md ${queue ? "btn-primary" : "btn-secondary"}`}
    disabled={disabled}
    onClick={onClick}
  >
    {label}
  </button>
);

/** "Backup for #N" (+ the card, shortened) plus a menu to back up a different queue entry */
export const BackupSplitButton = ({
  targets,
  defaultIdx,
  disabled,
  onSelect,
}: {
  targets: string[];
  defaultIdx: number;
  disabled?: boolean;
  onSelect: (slotIdx: number) => void;
}) => (
  <span className="join">
    <button
      type="button"
      className="btn btn-primary btn-sm md:btn-md join-item flex-nowrap"
      title={
        targets.length
          ? `Add as a backup for #${defaultIdx + 1} ${targets[defaultIdx]}`
          : "Queue a pick first"
      }
      disabled={disabled || !targets.length}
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
    <span className="dropdown dropdown-end join-item">
      <button
        type="button"
        tabIndex={0}
        aria-label="Choose which queued pick to back up"
        className="btn btn-primary btn-sm md:btn-md rounded-l-none border-l border-primary-content/30 px-2"
        disabled={disabled || !targets.length}
      >
        ▾
      </button>
      <ul className="dropdown-content menu menu-sm z-40 w-64 max-h-64 overflow-y-auto flex-nowrap rounded-box bg-base-200 shadow">
        {targets.map((name, idx) => (
          <li key={idx}>
            <a onClick={() => onSelect(idx)} className="truncate block">
              {`${idx + 1}. ${name}`}
            </a>
          </li>
        ))}
      </ul>
    </span>
  </span>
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
    {name}
    {isMine && " (you)"}
  </th>
);

export const BoardCellStyle = ({
  bgdClass,
  isCurrent,
  isMine,
  title,
  onClick,
  onHover,
  children,
}: {
  bgdClass?: string;
  isCurrent?: boolean;
  isMine?: boolean;
  title?: string;
  onClick?: MouseEventHandler;
  /** Pointer entered (true) / left (false) the cell */
  onHover?: (over: boolean) => void;
  children: ReactNode;
}) => (
  <td
    title={title}
    onClick={onClick}
    onMouseEnter={onHover && (() => onHover(true))}
    onMouseLeave={onHover && (() => onHover(false))}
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
