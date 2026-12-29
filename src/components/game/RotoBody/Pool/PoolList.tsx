import type { MouseEvent } from "react";
import type { CardOptions, GameCardFull, PickInfo } from "types/game";
import type { QueuedAs } from "../Queue/queue.utils";
import CardLine from "../CardLine";
import { FloatingPreview, PreviewButton, PreviewCard } from "../RotoBodyStyles";
import { usePreviewLatch } from "../dismiss.hook";
import { PoolRowStyle, RarityDot } from "./PoolStyles";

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
  // When there's no hover, add an eye button on each row
  const peek = usePreviewLatch<{ id: string }>();
  const shownCard = cards.find(({ id }) => id === peek.shown?.id);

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
            <li
              key={id}
              className="flex items-center border-b border-base-content/10"
            >
              <PoolRowStyle
                isSelected={selectedId === id}
                isMyTurn={isMyTurn}
                isAutopick={autopickId === id}
                isTaken={taken}
                clickable={!!onCardClick}
                onHover={(hovered) => onHover(hovered ? id : undefined)}
                onClick={
                  taken || !onCardClick
                    ? undefined
                    : (ev) => onCardClick(id, ev)
                }
              >
                <RarityDot rarity={card.rarity} />
                <CardLine
                  card={card}
                  taken={taken}
                  takenBy={info}
                  queued={queuedAs?.get(id)}
                  autopick={autopickId === id}
                />
              </PoolRowStyle>
              <PreviewButton
                className="md:hidden"
                active={peek.isLatched(id)}
                onClick={() => peek.toggle({ id })}
                onHover={(isHovered) =>
                  peek.hover(isHovered ? { id } : undefined)
                }
              />
            </li>
          );
        })}
      </ul>
      <FloatingPreview
        card={shownCard}
        cardOptions={cardOptions}
        className="md:hidden"
      />

      <aside
        aria-label="Card preview"
        className="hidden md:block sticky top-4 shrink-0"
      >
        {preview ? (
          <PreviewCard card={preview} cardOptions={cardOptions} />
        ) : (
          <div className="w-card h-card text-card italic opacity-50 flex items-center justify-center text-center p-4">
            Card Preview
          </div>
        )}
      </aside>
    </div>
  );
}
