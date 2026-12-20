import type { MouseEvent } from "react";
import type { CardOptions, GameCardFull, PickInfo } from "types/game";
import { TabLabels } from "types/game";
import Card from "../../Card/Card";
import {
  CardContainerWrapper,
  CardCounter,
  CardsWrapper,
} from "../../CardContainer/CardContainerStyles";
import { containerIcon } from "../../GameBody/GameBodyStyles";
import {
  BackupSelect,
  HideTakenToggle,
  NoMatches,
  PoolActionButton,
  PoolControls,
  PoolSearch,
  ShowMoreButton,
} from "../RotoBodyStyles";
import type { PoolFilters } from "./pool.utils";

type Props = {
  cards: GameCardFull[];
  /** Cards matching the filters / cards still available / cards in the pool */
  matchingCount: number;
  unclaimedCount: number;
  poolSize: number;
  cardOptions: CardOptions;
  pickInfo: PickInfo;
  selectedId?: string;
  filters: PoolFilters;
  setFilters: (filters: Partial<PoolFilters>) => void;
  hasMore: boolean;
  remaining: number;
  showMore: () => void;
  canPick: boolean;
  isMyTurn: boolean;
  /** Spectators: browse only (no pick / queue controls) */
  readOnly?: boolean;
  /** Names of the picks already queued (targets for "Backup for…") */
  backupTargets: string[];
  onPick: () => void;
  onQueue: () => void;
  onBackup: (slotIdx: number) => void;
  onCardClick: (id: string, ev: MouseEvent) => void;
};

export default function PoolGrid({
  cards,
  matchingCount,
  unclaimedCount,
  poolSize,
  cardOptions,
  pickInfo,
  selectedId,
  filters,
  setFilters,
  hasMore,
  remaining,
  showMore,
  canPick,
  isMyTurn,
  readOnly,
  backupTargets,
  onPick,
  onQueue,
  onBackup,
  onCardClick,
}: Props) {
  return (
    <CardContainerWrapper
      isPrimary={false}
      title={
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center">
              {containerIcon[TabLabels.pack]}
              Pool
              <CardCounter
                text={
                  matchingCount === poolSize
                    ? `${unclaimedCount} of ${poolSize} left`
                    : `${matchingCount} match`
                }
              />
            </span>
            {!readOnly && (
              <PoolActionButton
                label={isMyTurn ? "Pick Card" : "Not your turn"}
                disabled={!canPick}
                onClick={onPick}
              />
            )}
          </div>
          <PoolControls>
            <PoolSearch
              value={filters.text}
              onChange={(text) => setFilters({ text })}
            />
            <HideTakenToggle
              value={filters.hideTaken}
              onChange={(hideTaken) => setFilters({ hideTaken })}
            />
          </PoolControls>
          {!readOnly && (
            <PoolControls>
              <PoolActionButton
                label="Add to queue"
                disabled={!selectedId}
                onClick={onQueue}
              />
              <BackupSelect
                targets={backupTargets}
                disabled={!selectedId}
                onSelect={onBackup}
              />
            </PoolControls>
          )}
        </>
      }
    >
      <CardsWrapper hideCards={false}>
        {!cards.length ? (
          <NoMatches />
        ) : (
          cards.map(({ id, foil, card, playerId }) => (
            <Card
              key={id}
              card={card}
              isFoil={foil}
              showImage={cardOptions.showArt}
              className={`w-card h-card text-card ${playerId ? "opacity-40" : ""}`}
              container={TabLabels.pack}
              isSelected={selectedId === id}
              onClick={
                playerId || readOnly ? undefined : (ev) => onCardClick(id, ev)
              }
              pickInfo={pickInfo[id]}
            />
          ))
        )}
      </CardsWrapper>
      {hasMore && <ShowMoreButton remaining={remaining} onClick={showMore} />}
    </CardContainerWrapper>
  );
}
