import { useState } from "react";
import type { BasicPlayer, CardOptions, Game, PackFull } from "types/game";
import type { RotoPick } from "types/roto";
import type { AlertsReturn } from "components/base/common/Alerts/alerts.hook";
import type { RotoClockState } from "../index/services/local.controller";
import { RotoTabs } from "types/roto";
import ContainerTabs from "../GameBody/ContainerTabs";
import { TimerStyle } from "../GameBody/GameBodyStyles";
import PoolGrid from "./Pool/PoolGrid";
import DraftBoard from "./Board/DraftBoard";
import { TurnStripStyle } from "./RotoBodyStyles";
import useRotoController from "./roto.controller";

type Props = {
  game: Game;
  players: BasicPlayer[];
  packs: PackFull[];
  picks: RotoPick[];
  clock: RotoClockState | null;
  cardOptions: CardOptions;
  notify: AlertsReturn["newToast"];
};

const viewTabs = { pool: RotoTabs.pool, board: RotoTabs.board };

/** Follow a rotisserie draft without a seat: the pool and the draft board, read-only. */
export default function RotoViewer({ cardOptions, ...props }: Props) {
  const roto = useRotoController(props);
  const [tab, selectTab] = useState<RotoTabs>(RotoTabs.board);

  return (
    <div className="flex flex-col text-center w-full relative">
      <ContainerTabs
        tabs={viewTabs}
        selectedTab={tab}
        selectTab={selectTab}
        badges={{ [RotoTabs.pool]: String(roto.unclaimedCount) }}
      />
      <TurnStripStyle {...roto.turn} />

      {tab === RotoTabs.pool ? (
        <PoolGrid
          readOnly
          cards={roto.visible}
          matchingCount={roto.matchingCount}
          unclaimedCount={roto.unclaimedCount}
          poolSize={roto.pool.length}
          cardOptions={cardOptions}
          pickInfo={roto.pickInfo}
          filters={roto.filters}
          setFilters={roto.setFilters}
          hasMore={roto.hasMore}
          remaining={roto.remaining}
          showMore={roto.showMore}
          canPick={false}
          isMyTurn={false}
          backupTargets={[]}
          onPick={() => {}}
          onQueue={() => {}}
          onBackup={() => {}}
          onCardClick={() => {}}
        />
      ) : (
        <DraftBoard
          players={props.players}
          picks={props.picks}
          pool={roto.pool}
          roundCount={props.game.roundCount}
          state={roto.state}
          cardOptions={cardOptions}
        />
      )}

      {typeof roto.countdown === "number" && (
        <TimerStyle seconds={roto.countdown} paused={roto.paused} />
      )}
    </div>
  );
}
