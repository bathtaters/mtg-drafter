import type { MouseEventHandler } from "react";
import { TabLabels } from "types/game";
import { RotoTabs } from "types/roto";
import { redTimerSeconds } from "assets/constants";
import CardContainer from "../CardContainer/CardContainer";
import CardToolbar from "../CardToolbar/CardToolbar";
import ContainerTabs, { getTabBadges } from "../GameBody/ContainerTabs";
import {
  GameBodyHeader,
  GameBodyWrapper,
  RoundButton,
  ScreenOutline,
  TimerStyle,
} from "../GameBody/GameBodyStyles";
import PoolBrowser from "./Pool/PoolBrowser";
import DraftBoard from "./Board/DraftBoard";
import { ViewToggle } from "./Pool/PoolStyles";
import type { RotoArgs, RotoController } from "./roto.controller";
import { getBoard, getGameStatus } from "../shared/game.utils";

type Props = Pick<RotoArgs, "game" | "player" | "players" | "picks" | "queue" | "loadingPack" | "notify"> & {
  roto: RotoController;
  clickRoundBtn?: () => void;
  onLandClick?: MouseEventHandler;
  onExportClick?: MouseEventHandler;
  clickReload?: () => void;
};

export default function RotoBody({
  roto,
  clickRoundBtn,
  onLandClick,
  onExportClick,
  clickReload,
  ...props
}: Props) {
  const { game, player, players, notify } = props;
  const { selectedTab, selectTab, cardOptions } = roto;

  const deckBoard = selectedTab === RotoTabs.main ? TabLabels.main : TabLabels.side;
  const badges = {
    ...getTabBadges(player),
    [RotoTabs.pool]: String(roto.unclaimedCount),
    [RotoTabs.picks]: roto.state.started
      ? `${Math.min(roto.state.picksMade + 1, roto.state.picksTotal)}/${roto.state.picksTotal}`
      : undefined,
  };

  return (
    <GameBodyWrapper className={cardOptions.width}>
      <GameBodyHeader>
        <ContainerTabs
          tabs={RotoTabs}
          selectedTab={selectedTab}
          selectTab={selectTab}
          hideTabs={roto.hiddenTabs}
          badges={badges}
        />
        <CardToolbar
          setCardOptions={roto.setCardOptions}
          clickReload={clickReload}
          notify={notify}
        >
          <div className="flex flex-wrap items-center justify-center gap-4">
            <ViewToggle view={roto.view} setView={roto.setView} />
          </div>
        </CardToolbar>
      </GameBodyHeader>

      {clickRoundBtn && (
        <RoundButton
          disabled={props.loadingPack}
          onClick={clickRoundBtn}
          label={getGameStatus(game)}
        />
      )}

      {selectedTab === RotoTabs.pool ? (
        <PoolBrowser roto={roto} seat={roto} cardOptions={cardOptions} />
      ) : selectedTab === RotoTabs.picks ? (
        <DraftBoard
          players={players}
          picks={props.picks}
          cards={roto.poolById}
          roundCount={game.roundCount}
          state={roto.state}
          selfId={player.id}
          cardOptions={cardOptions}
        />
      ) : (
        <CardContainer
          type={deckBoard}
          cards={getBoard(player.cards, deckBoard)}
          lands={player.basics[deckBoard]}
          cardOptions={cardOptions}
          onClick={roto.clickBoardCard(deckBoard)}
          onLandClick={onLandClick}
          onExportClick={onExportClick}
        />
      )}

      {typeof roto.countdown === "number" && (
        <TimerStyle
          seconds={roto.countdown}
          paused={roto.paused}
          turnOf={roto.isMyTurn ? undefined : (roto.current?.name ?? "")}
        />
      )}
      {/* Your turn: outline the screen (the timer turns it red near the end) */}
      {roto.needsMe &&
        !roto.paused &&
        (roto.countdown ?? Infinity) >= redTimerSeconds && (
          <ScreenOutline className="border-secondary border-opacity-60" />
        )}
    </GameBodyWrapper>
  );
}
