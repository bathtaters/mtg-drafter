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
  BackupSplitButton,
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
import { QueueBadge } from "../CardLine";
import PoolFilterBar from "./PoolFilterBar";
import PoolList from "./PoolList";
import useArtPrefetch from "./prefetch.hook";

type Props = {
  roto: PoolBoard;
  cardOptions: CardOptions;
  /** The player's pick / queue controls (spectators just browse) */
  seat?: RotoController;
};

/** Hide taken cards and list/grid view (players find these under the card toolbar's cog) */
export const PoolViewOptions = ({ roto }: { roto: PoolBoard }) => (
  <>
    <ToggleSwitch
      label="Hide taken"
      value={roto.hideTaken}
      setValue={roto.setHideTaken}
      wrapperClass="gap-2 py-0"
      className="toggle-secondary toggle-sm"
    />
    <ViewToggle view={roto.view} setView={roto.setView} />
  </>
);

/** The card pool: search + filters, list or grid view, and (for players) pick/queue actions. */
export default function PoolBrowser({ roto, cardOptions, seat }: Props) {
  const { filters, view } = roto;
  const selectedId = roto.selected?.id;
  useArtPrefetch(roto.visible, cardOptions.showArt);
  const autopickCard = seat?.autopickCardId
    ? roto.poolById.get(seat.autopickCardId)
    : undefined;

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
          </div>

          <PoolControls>
            <PoolSearch
              value={filters.text}
              onChange={(text) => roto.setFilters({ text })}
            />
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
            {!seat && <PoolViewOptions roto={roto} />}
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
                label={roto.isMyTurn ? "Pick Card" : "Not your turn"}
                disabled={!seat.canPick}
                onClick={seat.clickPick}
              />
              <PoolActionButton
                queue
                label="Add to queue"
                disabled={!selectedId}
                onClick={seat.queueSelected}
              />
              <BackupSplitButton
                targets={seat.backupTargets}
                defaultIdx={seat.backupDefault}
                disabled={!selectedId}
                onSelect={seat.backupSelected}
              />
              {!roto.state.ended && (
                <span className="ml-auto flex flex-col items-end gap-1">
                  {autopickCard && (
                    // The card autopick would take (hover to see it)
                    <span className="relative group" tabIndex={0}>
                      <span className="badge badge-error gap-1 font-normal max-w-64">
                        <span className="truncate">
                          {autopickCard.card.name}
                        </span>
                        <span className="opacity-70 whitespace-nowrap">
                          {seat.autopickCardId === seat.nextQueuedCard
                            ? "(queue)"
                            : "(best guess)"}
                        </span>
                      </span>
                      <span className="hidden group-hover:block group-focus:block absolute right-0 top-full mt-2 z-50 pointer-events-none">
                        <Card
                          card={autopickCard.card}
                          isFoil={autopickCard.foil}
                          showImage={cardOptions.showArt}
                          className="w-card h-card text-card"
                          container={TabLabels.pack}
                        />
                      </span>
                    </span>
                  )}
                  <span title="Pick for you from your queue, else the best card for your colors">
                    <ToggleSwitch
                      label="Autopick"
                      value={roto.autopick}
                      setValue={seat.toggleAutopick}
                      wrapperClass="gap-2 p-0"
                      className="toggle-sm toggle-accent"
                    />
                  </span>
                </span>
              )}
            </PoolControls>
          )}
        </>
      }
    >
      {/* Clicking the background lets go of the selected card */}
      <div onClick={roto.deselect}>
      {view === "list" ? (
        <PoolList
          cards={roto.visible}
          pickInfo={roto.pickInfo}
          selectedId={selectedId}
          preview={roto.previewCard}
          cardOptions={cardOptions}
          queuedAs={seat?.queuedAs}
          autopickId={seat?.autopickCardId}
          isMyTurn={roto.isMyTurn}
          onCardClick={seat?.clickPoolCard}
          onHover={roto.setHoverId}
        />
      ) : (
        <CardsWrapper hideCards={false}>
          {!roto.visible.length ? (
            <NoMatches />
          ) : (
            roto.visible.map(({ id, foil, card, playerId }) => {
              const queued = seat?.queuedAs.get(id);
              return (
                <div key={id} className="relative">
                  <Card
                    card={card}
                    isFoil={foil}
                    showImage={cardOptions.showArt}
                    className={`w-card h-card text-card ${playerId ? "opacity-40" : ""}`}
                    container={TabLabels.pack}
                    isSelected={selectedId === id}
                    isHighlighted={seat?.autopickCardId === id}
                    selectedClass={roto.isMyTurn ? undefined : "bg-primary"}
                    onClick={
                      playerId || !seat
                        ? undefined
                        : (ev) => seat.clickPoolCard(id, ev)
                    }
                    pickInfo={roto.pickInfo[id]}
                  />
                  {(queued || seat?.autopickCardId === id) && (
                    <span className="absolute top-2 left-2 z-30 pointer-events-none flex gap-1">
                      {seat?.autopickCardId === id && (
                        <span className="badge badge-error badge-sm">
                          autopick
                        </span>
                      )}
                      {queued && <QueueBadge {...queued} />}
                    </span>
                  )}
                </div>
              );
            })
          )}
        </CardsWrapper>
      )}
      {roto.visible.length < roto.sorted.length && (
        <ShowMoreButton
          remaining={roto.sorted.length - roto.visible.length}
          onClick={roto.showMore}
        />
      )}
      </div>
    </CardContainerWrapper>
  );
}
