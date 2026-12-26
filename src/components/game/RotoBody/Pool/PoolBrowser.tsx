import type { CardOptions } from "types/game";
import { RotoTabs } from "types/roto";
import { useState } from "react";
import {
  CardContainerWrapper,
  CardCounter,
  ContainerLabelStyle,
} from "../../CardContainer/CardContainerStyles";
import { containerIcon } from "../../GameBody/GameBodyStyles";
import {
  AutopickTarget,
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
import PoolFilterBar from "./PoolFilterBar";
import { EmptyStyle } from "components/base/styles/AppStyles";
import PoolList from "./PoolList";
import PoolGrid from "./PoolGrid";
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
            {containerIcon[RotoTabs.pool]}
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
                    <AutopickTarget
                      name={autopickCard.card.name}
                      fromQueue={autopickCard.id === roto.nextQueued?.card}
                      onPeek={(peek) =>
                        roto.setPeekId(peek ? autopickCard.id : undefined)
                      }
                      onSelect={() => roto.setSelectedId(autopickCard.id)}
                    />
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
        <PoolGrid
          cards={roto.visible}
          pickInfo={roto.pickInfo}
          selectedId={selectedId}
          cardOptions={cardOptions}
          queuedAs={seat?.queuedAs}
          autopickId={seat?.autopickCardId}
          isMyTurn={roto.isMyTurn}
          onCardClick={seat?.clickPoolCard}
        />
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
