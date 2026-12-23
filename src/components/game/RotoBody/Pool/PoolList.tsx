import type { KeyboardEvent, MouseEvent } from "react";
import type { CardOptions, GameCardFull, PickInfo } from "types/game";
import { TabLabels } from "types/game";
import Card from "../../Card/Card";
import { symbolFix } from "../../Card/RenderedCard/card.services";
import { ManaCost } from "../Queue/QueueStyles";
import { NoMatches } from "../RotoBodyStyles";

type Props = {
  cards: GameCardFull[];
  pickInfo: PickInfo;
  selectedId?: string;
  /** The card shown in the preview panel (hovered, else selected) */
  preview?: GameCardFull;
  cardOptions: CardOptions;
  /** Only given to players (spectators can't select cards) */
  onCardClick?: (id: string, ev: MouseEvent) => void;
  onHover: (id?: string) => void;
};

const rarityColor: Record<string, string> = {
  common: "text-base-content/60",
  uncommon: "text-slate-400",
  rare: "text-yellow-500",
  mythic: "text-orange-600",
};

/** Compact one-line-per-card view of the pool, with a card preview beside it. */
export default function PoolList({
  cards,
  pickInfo,
  selectedId,
  preview,
  cardOptions,
  onCardClick,
  onHover,
}: Props) {
  if (!cards.length) return <NoMatches />;

  // One tab stop (the selected row, else the first); arrow keys move between rows
  const tabStopId = cards.some(({ id }) => id === selectedId)
    ? selectedId
    : cards[0].id;

  const onKey = (id: string, taken: boolean) => (ev: KeyboardEvent) => {
    const row = ev.currentTarget as HTMLElement;
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      ev.preventDefault();
      const next =
        ev.key === "ArrowDown"
          ? row.nextElementSibling
          : row.previousElementSibling;
      (next as HTMLElement | null)?.focus();
      return;
    }
    if (taken || !onCardClick || (ev.key !== "Enter" && ev.key !== " ")) return;
    ev.preventDefault();
    onCardClick(id, ev as unknown as MouseEvent);
  };

  return (
    <div className="flex gap-4 items-start text-left">
      <ul
        role="listbox"
        aria-label="Cards in the pool"
        className="flex-grow min-w-0 flex flex-col"
        onMouseLeave={() => onHover(undefined)}
      >
        {cards.map(({ id, card, playerId }) => {
          const taken = !!playerId;
          const info = pickInfo[id];
          return (
            <li
              key={id}
              role="option"
              aria-selected={selectedId === id}
              aria-disabled={taken || !onCardClick}
              tabIndex={id === tabStopId ? 0 : -1}
              onMouseEnter={() => onHover(id)}
              onFocus={() => onHover(id)}
              onBlur={() => onHover(undefined)}
              onClick={
                taken || !onCardClick ? undefined : (ev) => onCardClick(id, ev)
              }
              onKeyDown={onKey(id, taken)}
              className={`flex items-center gap-2 px-2 py-1 rounded cursor-default border-b border-base-content/10 ${
                selectedId === id
                  ? "bg-secondary/30"
                  : "hover:bg-base-content/10"
              } ${taken ? "opacity-50" : onCardClick ? "cursor-pointer" : ""}`}
            >
              <span
                className={`${rarityColor[card.rarity ?? ""] ?? "opacity-40"} text-xs`}
              >
                ⬤
              </span>
              <span className="min-w-16 shrink-0">
                <ManaCost html={symbolFix(card.manaCost ?? null, false)} />
              </span>
              <span className="min-w-0 flex-grow truncate">
                <span className={`font-medium ${taken ? "line-through" : ""}`}>
                  {card.name}
                </span>
                <span className="ml-2 text-xs opacity-60">{card.type}</span>
              </span>
              {taken && (
                <span className="badge badge-ghost badge-sm shrink-0">
                  {info?.name}
                  {info?.pick ? ` #${info.pick}` : ""}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <aside
        aria-label="Card preview"
        className="hidden md:block sticky top-4 shrink-0"
      >
        {preview ? (
          <Card
            card={preview.card}
            isFoil={preview.foil}
            showImage={cardOptions.showArt}
            className="w-card h-card text-card"
            container={TabLabels.pack}
          />
        ) : (
          <div className="w-card h-card text-card italic opacity-50 flex items-center justify-center text-center p-4">
            Hover or select a card to preview it
          </div>
        )}
      </aside>
    </div>
  );
}
