import type { MouseEventHandler, ReactNode } from "react";
import PoolViewIcon from "components/svgs/PoolViewIcon";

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
  <>
    <input
      type="search"
      value={value}
      onChange={(ev) => onChange(ev.target.value)}
      placeholder="Search name, type or rules text"
      aria-label="Search the pool"
      className="input input-bordered input-secondary input-sm flex-grow max-w-sm"
    />
    <SearchHelp />
  </>
);

const searchHelp: [string, string][] = [
  ["goblin token", "Both words, anywhere (name, type or rules)"],
  ['"draw a card"', "That exact phrase"],
  ["name:bolt  (or n:, title:)", "Card name only"],
  ["type:goblin  (or t:)", "Type line only"],
  ['text:flying  (or o:, rules:)', "Rules text only"],
  ['o:"enters the"', "Combine a field with a phrase"],
];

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
  view: "list" | "grid";
  setView: (view: "list" | "grid") => void;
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
