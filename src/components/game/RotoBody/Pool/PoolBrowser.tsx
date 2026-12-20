import type { CardOptions } from "types/game";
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
  ViewToggle,
} from "../RotoBodyStyles";
import type { RotoController } from "../roto.controller";
import PoolFilterBar from "./PoolFilterBar";
import PoolList from "./PoolList";

type Props = {
  roto: RotoController;
  cardOptions: CardOptions;
  /** Spectators: browse only (no pick / queue controls) */
  readOnly?: boolean;
};

/** The card pool: search + filters, list or grid view, and (for players) pick/queue actions. */
export default function PoolBrowser({ roto, cardOptions, readOnly }: Props) {
  const { filters, selectedId, view } = roto;

  return (
    <CardContainerWrapper
      isPrimary={false}
      title={
        <>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="flex items-center">
              {containerIcon[TabLabels.pack]}
              Pool
              <CardCounter
                text={
                  roto.matchingCount === roto.pool.length
                    ? `${roto.unclaimedCount} of ${roto.pool.length} left`
                    : `${roto.matchingCount} match`
                }
              />
            </span>
            <span className="flex items-center gap-2">
              <ViewToggle view={view} setView={roto.setView} />
              {!readOnly && (
                <PoolActionButton
                  label={roto.isMyTurn ? "Pick Card" : "Not your turn"}
                  disabled={!roto.canPick}
                  onClick={roto.clickPick}
                />
              )}
            </span>
          </div>

          <PoolControls>
            <PoolSearch
              value={filters.text}
              onChange={(text) => roto.setFilters({ text })}
            />
            <span className="flex items-center gap-2">
              <button
                type="button"
                aria-expanded={roto.filtersOpen}
                className="btn btn-sm btn-outline btn-secondary"
                onClick={() => roto.setFiltersOpen((open) => !open)}
              >
                {roto.activeFilters > 0
                  ? `Filters (${roto.activeFilters})`
                  : "Filters"}
              </button>
              <HideTakenToggle
                value={filters.hideTaken}
                onChange={(hideTaken) => roto.setFilters({ hideTaken })}
              />
            </span>
          </PoolControls>

          {roto.filtersOpen && (
            <PoolFilterBar
              filters={filters}
              setFilters={roto.setFilters}
              clearFilters={roto.clearFilters}
              activeCount={roto.activeFilters}
            />
          )}

          {!readOnly && (
            <PoolControls>
              <PoolActionButton
                label="Add to queue"
                disabled={!selectedId}
                onClick={roto.queueSelected}
              />
              <BackupSelect
                targets={roto.backupTargets}
                disabled={!selectedId}
                onSelect={roto.backupSelected}
              />
            </PoolControls>
          )}
        </>
      }
    >
      {view === "list" ? (
        <PoolList
          cards={roto.visible}
          pickInfo={roto.pickInfo}
          selectedId={selectedId}
          preview={roto.previewCard}
          cardOptions={cardOptions}
          readOnly={readOnly}
          onCardClick={roto.clickPoolCard}
          onHover={roto.setHoverId}
        />
      ) : (
        <CardsWrapper hideCards={false}>
          {!roto.visible.length ? (
            <NoMatches />
          ) : (
            roto.visible.map(({ id, foil, card, playerId }) => (
              <Card
                key={id}
                card={card}
                isFoil={foil}
                showImage={cardOptions.showArt}
                className={`w-card h-card text-card ${playerId ? "opacity-40" : ""}`}
                container={TabLabels.pack}
                isSelected={selectedId === id}
                onClick={
                  playerId || readOnly
                    ? undefined
                    : (ev) => roto.clickPoolCard(id, ev)
                }
                pickInfo={roto.pickInfo[id]}
              />
            ))
          )}
        </CardsWrapper>
      )}
      {roto.hasMore && (
        <ShowMoreButton remaining={roto.remaining} onClick={roto.showMore} />
      )}
    </CardContainerWrapper>
  );
}
