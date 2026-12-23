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
  NoMatches,
  PoolActionButton,
  PoolControls,
  PoolSearch,
  ShowMoreButton,
  ViewToggle,
} from "../RotoBodyStyles";
import type { PoolBoard } from "../pool.controller";
import type { RotoController } from "../roto.controller";
import ToggleSwitch from "components/base/common/FormElements/ToggleSwitch";
import PoolFilterBar from "./PoolFilterBar";
import PoolList from "./PoolList";

type Props = {
  roto: PoolBoard;
  cardOptions: CardOptions;
  /** The player's pick / queue controls (spectators just browse) */
  seat?: RotoController;
};

/** The card pool: search + filters, list or grid view, and (for players) pick/queue actions. */
export default function PoolBrowser({ roto, cardOptions, seat }: Props) {
  const { filters, view } = roto;
  const selectedId = roto.selected?.id;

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
                  roto.sorted.length === roto.pool.length
                    ? `${roto.unclaimedCount} of ${roto.pool.length} left`
                    : `${roto.sorted.length} match`
                }
              />
            </span>
            <span className="flex items-center gap-2">
              <ViewToggle view={view} setView={roto.setView} />
              {seat && (
                <PoolActionButton
                  label={roto.isMyTurn ? "Pick Card" : "Not your turn"}
                  disabled={!seat.canPick}
                  onClick={seat.clickPick}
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
              <ToggleSwitch
                label="Hide taken"
                value={filters.hideTaken}
                setValue={(hideTaken) => roto.setFilters({ hideTaken })}
                wrapperClass="gap-2 py-0"
                className="toggle-secondary toggle-sm"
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

          {seat && (
            <PoolControls>
              <PoolActionButton
                label="Add to queue"
                disabled={!selectedId}
                onClick={seat.queueSelected}
              />
              <BackupSelect
                targets={seat.backupTargets}
                disabled={!selectedId}
                onSelect={seat.backupSelected}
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
          onCardClick={seat?.clickPoolCard}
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
                  playerId || !seat
                    ? undefined
                    : (ev) => seat.clickPoolCard(id, ev)
                }
                pickInfo={roto.pickInfo[id]}
              />
            ))
          )}
        </CardsWrapper>
      )}
      {roto.visible.length < roto.sorted.length && (
        <ShowMoreButton
          remaining={roto.sorted.length - roto.visible.length}
          onClick={roto.showMore}
        />
      )}
    </CardContainerWrapper>
  );
}
