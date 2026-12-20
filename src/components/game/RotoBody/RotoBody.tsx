import type { MouseEventHandler } from "react";
import type {
  BasicPlayer,
  Game,
  PackFull,
  PickCard,
  PlayerFull,
  SwapCard,
} from "types/game";
import type { RotoPick } from "types/roto";
import type { AlertsReturn } from "components/base/common/Alerts/alerts.hook";
import type { RotoClockState } from "../index/services/local.controller";
import { TabLabels } from "types/game";
import { RotoTabs } from "types/roto";
import CardContainer from "../CardContainer/CardContainer";
import CardToolbar from "../CardToolbar/CardToolbar";
import ContainerTabs, { getTabBadges } from "../GameBody/ContainerTabs";
import {
  GameBodyHeader,
  GameBodyWrapper,
  RoundButton,
  TimerStyle,
} from "../GameBody/GameBodyStyles";
import PoolGrid from "./Pool/PoolGrid";
import DraftBoard from "./Board/DraftBoard";
import { TurnStripStyle } from "./RotoBodyStyles";
import useRotoController from "./roto.controller";
import { getBoard, getGameStatus } from "../shared/game.utils";

type Props = {
  game: Game;
  player: Omit<PlayerFull, "timer">;
  players: BasicPlayer[];
  packs: PackFull[];
  picks: RotoPick[];
  clock: RotoClockState | null;
  loadingPack: boolean;
  pickCard: PickCard;
  swapCard: SwapCard;
  clickRoundBtn?: () => void;
  onLandClick?: MouseEventHandler;
  clickReload?: () => void;
  notify: AlertsReturn["newToast"];
};

export default function RotoBody({
  clickRoundBtn,
  onLandClick,
  clickReload,
  ...props
}: Props) {
  const { game, player, players, notify } = props;
  const roto = useRotoController(props);
  const { selectedTab, cardOptions } = roto;

  const badges = {
    ...getTabBadges(player as PlayerFull),
    [RotoTabs.pool]: String(roto.unclaimedCount),
    [RotoTabs.board]: roto.state.started
      ? `${Math.min(roto.state.picksMade + 1, roto.state.picksTotal)}/${roto.state.picksTotal}`
      : undefined,
  };

  return (
    <GameBodyWrapper className={cardOptions.width}>
      <GameBodyHeader>
        <ContainerTabs
          tabs={RotoTabs}
          selectedTab={selectedTab}
          selectTab={roto.selectTab}
          badges={badges}
        />
        <CardToolbar
          setCardOptions={roto.setCardOptions}
          clickReload={clickReload}
          notify={notify}
        />
      </GameBodyHeader>

      <TurnStripStyle {...roto.turn} />

      {clickRoundBtn && (
        <RoundButton onClick={clickRoundBtn} label={getGameStatus(game)} />
      )}

      {selectedTab === RotoTabs.pool ? (
        <PoolGrid
          cards={roto.visible}
          matchingCount={roto.matchingCount}
          unclaimedCount={roto.unclaimedCount}
          poolSize={roto.pool.length}
          cardOptions={cardOptions}
          pickInfo={roto.pickInfo}
          selectedId={roto.selectedId}
          filters={roto.filters}
          setFilters={roto.setFilters}
          hasMore={roto.hasMore}
          remaining={roto.remaining}
          showMore={roto.showMore}
          canPick={roto.canPick}
          isMyTurn={roto.isMyTurn}
          onPick={roto.clickPick}
          onCardClick={roto.clickPoolCard}
        />
      ) : selectedTab === RotoTabs.board ? (
        <DraftBoard
          players={players}
          picks={props.picks}
          pool={roto.pool}
          roundCount={game.roundCount}
          state={roto.state}
          selfId={player.id}
          cardOptions={cardOptions}
        />
      ) : (
        <CardContainer
          type={selectedTab === RotoTabs.main ? TabLabels.main : TabLabels.side}
          cards={getBoard(
            player.cards,
            selectedTab === RotoTabs.main ? TabLabels.main : TabLabels.side,
          )}
          lands={player.basics[selectedTab === RotoTabs.main ? "main" : "side"]}
          cardOptions={cardOptions}
          onClick={roto.clickBoardCard(
            selectedTab === RotoTabs.main ? "main" : "side",
          )}
          onLandClick={onLandClick}
        />
      )}

      {typeof roto.countdown === "number" && (
        <TimerStyle seconds={roto.countdown} paused={roto.paused} />
      )}
    </GameBodyWrapper>
  );
}
