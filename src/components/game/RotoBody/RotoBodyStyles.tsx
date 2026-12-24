import type { ChangeEventHandler, MouseEventHandler, ReactNode } from "react";
import type { CardOptions, GameCardFull } from "types/game";
import { useEffect, useRef, useState } from "react";
import { TabLabels } from "types/game";
import Card from "../Card/Card";
import PoolViewIcon from "components/svgs/PoolViewIcon";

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
  <>
    <input
      type="search"
      value={value}
      onChange={
        ((ev) =>
          onChange(ev.target.value)) as ChangeEventHandler<HTMLInputElement>
      }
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

/** "Backup for #N" (+ the card, shortened) plus a menu to back up a different queue entry */
export function BackupSplitButton({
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
        <ul className="absolute right-0 top-full mt-1 menu menu-sm z-40 w-64 max-h-64 overflow-y-auto flex-nowrap rounded-box bg-base-200 text-base-content shadow">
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

export const NoMatches = () => (
  <div className="italic opacity-60 my-12">No cards match.</div>
);

// -- DRAFT BOARD -- \\

/** A card preview pinned to the bottom-left corner of the screen */
export const FloatingPreview = ({
  card,
  cardOptions,
  className = "",
}: {
  card?: GameCardFull;
  cardOptions: CardOptions;
  className?: string;
}) =>
  card && (
    <div className={`fixed bottom-4 left-4 z-40 pointer-events-none ${className}`}>
      <Card
        card={card.card}
        isFoil={card.foil}
        showImage={cardOptions.showArt}
        className="w-card h-card text-card"
        container={TabLabels.pack}
      />
    </div>
  );

/** A card preview beside an element: above and to the left of it, unless it's
 *  in the top or left half of the screen (then below / to the right) */
export const AnchoredPreview = ({
  card,
  anchor,
  cardOptions,
}: {
  card?: GameCardFull;
  anchor?: DOMRect;
  cardOptions: CardOptions;
}) => {
  if (!card || !anchor) return null;
  const above = anchor.top > window.innerHeight / 2;
  const left = anchor.left > window.innerWidth / 2;
  return (
    <div
      className={`fixed z-40 pointer-events-none ${above ? "-translate-y-full" : ""} ${left ? "-translate-x-full" : ""}`}
      style={{
        top: above ? anchor.top : anchor.bottom,
        left: left ? anchor.left : anchor.right,
      }}
    >
      <Card
        card={card.card}
        isFoil={card.foil}
        showImage={cardOptions.showArt}
        className="w-card h-card text-card"
        container={TabLabels.pack}
      />
    </div>
  );
};

export const BoardScroller = ({ children }: { children: ReactNode }) => (
  <div className="w-full flex-grow overflow-x-auto pb-2">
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
  children,
}: {
  bgdClass?: string;
  isCurrent?: boolean;
  isMine?: boolean;
  title?: string;
  children: ReactNode;
}) => (
  <td title={title} className="align-top p-1">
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
