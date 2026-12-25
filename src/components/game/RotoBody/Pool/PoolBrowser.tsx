import type { CardOptions } from "types/game";
import { TabLabels } from "types/game";
import { useState } from "react";
import Card from "../../Card/Card";
import {
  CardContainerWrapper,
  CardCounter,
  CardsWrapper,
  ContainerLabelStyle,
} from "../../CardContainer/CardContainerStyles";
import { containerIcon } from "../../GameBody/GameBodyStyles";
import {
  PoolActionButton,
  PoolControls,
  PoolSearch,
  ShowMoreButton,
  ViewToggle,
} from "./PoolStyles";
import BackupSplitButton from "./BackupSplitButton";
import type { PoolBoard } from "../pool.controller";
import type { RotoController } from "../roto.controller";
import ToggleSwitch from "components/base/common/FormElements/ToggleSwitch";
import { AutopickBadge, QueueBadge } from "../CardLine";
import PoolFilterBar from "./PoolFilterBar";
import { EmptyStyle } from "components/base/styles/AppStyles";
import PoolList from "./PoolList";
import useArtPrefetch from "./prefetch.hook";
import CopyTableButton from "../CopyTableButton";
import { buildPoolTable } from "../export.utils";

type Props = {
  roto: PoolBoard;
  cardOptions: CardOptions;
  /** The player's pick / queue controls (spectators just browse) */
  seat?: RotoController;
};

/** The card pool: search + filters, list or grid view, and (for players) pick/queue actions. */
export default function PoolBrowser({ roto, cardOptions, seat }: Props) {
  const { filters, view } = roto;
  const [filtersOpen, setFiltersOpen] = useState(false);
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
          <ContainerLabelStyle>
            {containerIcon[TabLabels.pack]}
            Pool
            <CardCounter
              text={
                roto.sorted.length === roto.pool.length
                  ? `${roto.unclaimedCount} of ${roto.pool.length} left`
                  : `${roto.sorted.length} match`
              }
            />
          </ContainerLabelStyle>

          <PoolControls>
            <PoolSearch
              value={filters.text}
              onChange={(text) => roto.setFilters({ text })}
            />
            <button
              type="button"
              aria-expanded={filtersOpen}
              className="btn btn-sm btn-outline btn-secondary"
              onClick={() => setFiltersOpen((open) => !open)}
            >
              {roto.activeFilters > 0
                ? `Filters (${roto.activeFilters})`
                : "Filters"}
            </button>
            {/* (Players find this under the card toolbar's cog) */}
            {!seat && <ViewToggle view={view} setView={roto.setView} />}
            <CopyTableButton
              className="ml-auto"
              disabled={!roto.sorted.length}
              getTable={() => buildPoolTable(roto.sorted, roto.pickInfo)}
            />
          </PoolControls>

          {filtersOpen && (
            <PoolFilterBar
              filters={filters}
              setFilters={roto.setFilters}
              clearFilters={roto.clearFilters}
              activeCount={roto.activeFilters}
              showMine={!!seat}
              hideTaken={roto.hideTaken}
              setHideTaken={roto.setHideTaken}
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
                    // The card autopick would take: hover to preview it, click to select it
                    <button
                      type="button"
                      title="Autopick will take this card (click to select it)"
                      className="badge badge-error gap-1 font-normal max-w-64 cursor-pointer"
                      onMouseEnter={() => roto.setPeekId(autopickCard.id)}
                      onMouseLeave={() => roto.setPeekId(undefined)}
                      onFocus={() => roto.setPeekId(autopickCard.id)}
                      onBlur={() => roto.setPeekId(undefined)}
                      onClick={() => roto.setSelectedId(autopickCard.id)}
                    >
                      <span className="truncate">{autopickCard.card.name}</span>
                      <span className="opacity-70 whitespace-nowrap">
                        {seat.autopickCardId === roto.nextQueued?.card
                          ? "(queue)"
                          : seat.autopickCardId === selectedId
                            ? "(selected)"
                            : "(best guess)"}
                      </span>
                    </button>
                  )}
                  <span title="Pick for you from your queue, else your selected card, else the best card for your colors">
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
      {!roto.visible.length ? (
        <EmptyStyle>No cards match.</EmptyStyle>
      ) : view === "list" ? (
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
          {roto.visible.map(({ id, foil, card, playerId }) => {
            const queued = seat?.queuedAs.get(id);
            const isAutopick = seat?.autopickCardId === id;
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
                  selectedClass={roto.isMyTurn ? undefined : "bg-primary"}
                  onClick={
                    playerId || !seat
                      ? undefined
                      : (ev) => seat.clickPoolCard(id, ev)
                  }
                  pickInfo={roto.pickInfo[id]}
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
