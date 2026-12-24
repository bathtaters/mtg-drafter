import type { MouseEvent } from "react";
import type { CardOptions, GameCardFull, PickInfo } from "types/game";
import { TabLabels } from "types/game";
import Card from "../../Card/Card";
import type { QueuedAs } from "../Queue/queue.utils";
import CardLine from "../CardLine";
import { NoMatches } from "../RotoBodyStyles";

type Props = {
  cards: GameCardFull[];
  pickInfo: PickInfo;
  selectedId?: string;
  /** The card shown in the preview panel (see `previewCard`) */
  preview?: GameCardFull;
  cardOptions: CardOptions;
  /** Where cards sit in the player's queue */
  queuedAs?: Map<string, QueuedAs>;
  /** The card the player's autopick would take */
  autopickId?: string;
  /** It's the player's turn: selecting a card means picking it (else queueing it) */
  isMyTurn?: boolean;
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
  queuedAs,
  autopickId,
  isMyTurn,
  onCardClick,
  onHover,
}: Props) {
  if (!cards.length) return <NoMatches />;

  return (
    <div className="flex gap-4 items-start text-left">
      <ul
        className="flex-grow min-w-0 flex flex-col"
        onMouseLeave={() => onHover(undefined)}
      >
        {cards.map(({ id, card, playerId }) => {
          const taken = !!playerId;
          const info = pickInfo[id];
          return (
            <li key={id} className="border-b border-base-content/10">
              <button
                type="button"
                aria-pressed={selectedId === id}
                onMouseEnter={() => onHover(id)}
                onFocus={() => onHover(id)}
                onBlur={() => onHover(undefined)}
                onClick={
                  taken || !onCardClick
                    ? undefined
                    : (ev) => onCardClick(id, ev)
                }
                className={`w-full flex items-center gap-2 px-2 py-1 rounded text-left ${
                  selectedId === id
                    ? isMyTurn
                      ? "bg-secondary/30"
                      : "bg-primary/30"
                    : autopickId === id
                      ? "bg-error/30"
                      : "hover:bg-base-content/10"
                } ${autopickId === id ? "ring-2 ring-inset ring-error" : ""} ${taken ? "opacity-50" : onCardClick ? "cursor-pointer" : "cursor-default"}`}
              >
                <span
                  className={`${rarityColor[card.rarity ?? ""] ?? "opacity-40"} text-xs`}
                >
                  ⬤
                </span>
                <CardLine
                  card={card}
                  taken={taken}
                  takenBy={`${info?.name ?? ""}${info?.pick ? ` #${info.pick}` : ""}`}
                  queued={queuedAs?.get(id)}
                  autopick={autopickId === id}
                />
              </button>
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
            Card Preview
          </div>
        )}
      </aside>
    </div>
  );
}
