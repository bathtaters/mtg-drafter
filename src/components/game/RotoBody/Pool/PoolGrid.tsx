import type { MouseEvent } from "react";
import type { CardOptions, GameCardFull, PickInfo } from "types/game";
import type { QueuedAs } from "../Queue/queue.utils";
import { TabLabels } from "types/game";
import Card from "../../Card/Card";
import { CardsWrapper } from "../../CardContainer/CardContainerStyles";
import { AutopickBadge, QueueBadge } from "../CardLine";

type Props = {
  cards: GameCardFull[];
  pickInfo: PickInfo;
  selectedId?: string;
  cardOptions: CardOptions;
  /** Where cards sit in the player's queue */
  queuedAs?: Map<string, QueuedAs>;
  /** The card the player's autopick would take */
  autopickId?: string;
  /** It's the player's turn: selecting a card means picking it (else queueing it) */
  isMyTurn?: boolean;
  /** Only given to players (spectators can't select cards) */
  onCardClick?: (id: string, ev: MouseEvent) => void;
};

/** The pool as full cards (with queue / autopick badges in the corner). */
export default function PoolGrid({
  cards,
  pickInfo,
  selectedId,
  cardOptions,
  queuedAs,
  autopickId,
  isMyTurn,
  onCardClick,
}: Props) {
  return (
    <CardsWrapper hideCards={false}>
      {cards.map(({ id, foil, card, playerId }) => {
        const queued = queuedAs?.get(id);
        const isAutopick = autopickId === id;
        return (
          <div key={id} className="relative">
            <Card
              card={card}
              isFoil={foil}
              showImage={cardOptions.showArt}
              className={`w-card h-card text-card ${playerId ? "opacity-40" : ""}`}
              container={TabLabels.pack}
              isSelected={selectedId === id}
              isHighlighted={isAutopick}
              selectedClass={isMyTurn ? undefined : "bg-primary"}
              onClick={
                playerId || !onCardClick
                  ? undefined
                  : (ev) => onCardClick(id, ev)
              }
              pickInfo={pickInfo[id]}
            />
            {(queued || isAutopick) && (
              <span className="absolute top-2 left-2 z-30 pointer-events-none flex gap-1">
                {isAutopick && <AutopickBadge />}
                {queued && <QueueBadge {...queued} />}
              </span>
            )}
          </div>
        );
      })}
    </CardsWrapper>
  );
}
