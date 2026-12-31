import type { MouseEventHandler, ReactNode } from "react";
import type { PoolView } from "../pool.controller";
import PoolViewIcon from "components/svgs/PoolViewIcon";
import AutoIcon from "components/svgs/AutoIcon";
import { searchHelp } from "assets/strings";

export const PoolControls = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2 pt-3">{children}</div>
);

export const PoolSearch = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (text: string) => void;
}) => (
  <>
    <input
      type="search"
      value={value}
      onChange={(ev) => onChange(ev.target.value)}
      placeholder="Search name, type or rules text"
      aria-label="Search the pool"
      className="input input-secondary input-sm grow max-w-sm"
    />
    <SearchHelp />
  </>
);

/** "?" that lists the search syntax on hover (or keyboard focus) */
const SearchHelp = () => (
  <span className="relative group">
    <span
      tabIndex={0}
      aria-label="Search help"
      className="btn btn-circle btn-xs btn-ghost border border-current"
    >
      ?
    </span>
    <span
      role="tooltip"
      className="hidden group-hover:block group-focus-within:block absolute left-0 top-full mt-2 z-50 w-80 p-3 rounded-box bg-base-200 text-base-content text-sm font-normal shadow-lg"
    >
      <span className="block font-medium mb-1">Search tips</span>
      {searchHelp.map(([example, meaning]) => (
        <span key={example} className="flex gap-2 py-0.5">
          <code className="w-40 shrink-0">{example}</code>
          <span className="opacity-80">{meaning}</span>
        </span>
      ))}
    </span>
  </span>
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

export const ViewToggle = ({
  view,
  setView,
}: {
  view: PoolView;
  setView: (view: PoolView) => void;
}) => (
  <span className="flex items-center gap-2">
    <PoolViewIcon className="h-7 w-auto fill-base-100 stroke-secondary" />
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
          {option === "list" ? "List" : "Cards"}
        </button>
      ))}
    </span>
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

// -- Filter bar -- \\

export const FilterChip = ({
  active,
  label,
  title,
  children,
  onClick,
}: {
  active: boolean;
  label: string;
  title?: string;
  children?: ReactNode;
  onClick: () => void;
}) => (
  <button
    type="button"
    aria-pressed={active}
    aria-label={children ? label : undefined}
    title={title ?? (children ? label : undefined)}
    onClick={onClick}
    className={`btn btn-xs ${active ? "btn-secondary" : "btn-outline btn-secondary"}`}
  >
    {children ?? label}
  </button>
);

export const FilterGroup = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => (
  <div
    className="flex flex-wrap items-center gap-1"
    role="group"
    aria-label={label}
  >
    <span className="w-20 text-left text-xs font-medium opacity-70">
      {label}
    </span>
    {children}
  </div>
);

// -- Cards -- \\

/** The card that will be picked for you: hover to preview it, click to select it */
export const AutopickTarget = ({
  name,
  source,
  active,
  onPeek,
  onSelect,
}: {
  name: string;
  /** Where the card comes from */
  source: "queue" | "selected" | "guess";
  /** Autopick is on */
  active: boolean;
  onPeek: (peek: boolean) => void;
  onSelect: () => void;
}) => (
  <button
    type="button"
    title={`${active ? "Autopick on:" : "If time runs out"} this is your next pick`}
    className="badge badge-error gap-1 font-normal max-w-64 cursor-pointer"
    onMouseEnter={() => onPeek(true)}
    onMouseLeave={() => onPeek(false)}
    onFocus={() => onPeek(true)}
    onBlur={() => onPeek(false)}
    onClick={onSelect}
  >
    <AutoIcon className="h-3.5 w-auto shrink-0 stroke-current fill-none" />
    <span className="truncate">{name}</span>
    <span className="opacity-70 whitespace-nowrap">
      {source === "guess" ? "(best guess)" : `(${source})`}
    </span>
  </button>
);

/** One row of the list view (a selection is tinted like the action it leads to) */
export const PoolRowStyle = ({
  isSelected,
  isMyTurn,
  isAutopick,
  isTaken,
  clickable,
  onClick,
  onHover,
  children,
}: {
  isSelected: boolean;
  isMyTurn?: boolean;
  isAutopick: boolean;
  isTaken: boolean;
  clickable: boolean;
  onClick?: MouseEventHandler;
  onHover: (hovered: boolean) => void;
  children: ReactNode;
}) => {
  const background = isSelected
    ? isMyTurn
      ? "bg-secondary/30"
      : "bg-primary/30"
    : isAutopick
      ? "bg-error/30"
      : "hover:bg-base-content/10";
  const cursor = isTaken
    ? "opacity-50"
    : clickable
      ? "cursor-pointer"
      : "cursor-default";
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onMouseEnter={() => onHover(true)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
      onClick={onClick}
      className={`grow min-w-0 flex items-center gap-2 px-2 py-1 rounded text-left ${background} ${
        isAutopick ? "ring-2 ring-inset ring-error" : ""
      } ${cursor}`}
    >
      {children}
    </button>
  );
};

const rarityColor: Record<string, string> = {
  common: "text-base-content/60",
  uncommon: "text-slate-400",
  rare: "text-yellow-500",
  mythic: "text-orange-600",
};

export const RarityDot = ({ rarity }: { rarity?: string | null }) => (
  <span className={`${rarityColor[rarity ?? ""] ?? "opacity-40"} text-xs`}>
    ⬤
  </span>
);
