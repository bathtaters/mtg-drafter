import type { MouseEventHandler } from "react";
import { useEffect } from "react";
import type {
  BasicPlayer,
  Game,
  PackFull,
  PickCard,
  PlayerFull,
  SwapCard,
} from "types/game";
import type { QueueSlot, RotoClockState, RotoPick } from "types/roto";
import type { AlertsReturn } from "components/base/common/Alerts/alerts.hook";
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
import QueuePanel from "./Queue/QueuePanel";
import DraftBoard from "./Board/DraftBoard";
import { ViewToggle } from "./Pool/PoolStyles";
import useRotoController from "./roto.controller";
import { gameIsEnded, getBoard, getGameStatus } from "../shared/game.utils";

type Props = {
  game: Game;
  player: Omit<PlayerFull, "timer">;
  players: BasicPlayer[];
  packs: PackFull[];
  picks: RotoPick[];
  clock: RotoClockState | null;
  queue: QueueSlot[];
  setQueue: (slots: QueueSlot[]) => void;
  loadingPack: boolean;
  pickCard: PickCard;
  swapCard: SwapCard;
  setAutopick: (playerId: BasicPlayer["id"], enabled: boolean) => void;
  clickRoundBtn?: () => void;
  onLandClick?: MouseEventHandler;
  clickReload?: () => void;
  notify: AlertsReturn["newToast"];
};

const endedHiddenTabs = [RotoTabs.pool, RotoTabs.queue];

export default function RotoBody({
  clickRoundBtn,
  onLandClick,
  clickReload,
  ...props
}: Props) {
  const { game, player, players, notify } = props;
  const roto = useRotoController(props);
  const { selectedTab, cardOptions } = roto;

  // The Queue tab only exists on narrow screens: going wide shows it beside the pool
  const { selectTab } = roto;
  useEffect(() => {
    if (selectedTab !== RotoTabs.queue) return;
    const wide = window.matchMedia("(min-width: 1024px)"); // (Tailwind's lg)
    const onWide = () => wide.matches && selectTab(RotoTabs.pool);
    onWide();
    wide.addEventListener("change", onWide);
    return () => wide.removeEventListener("change", onWide);
  }, [selectedTab, selectTab]);

  // Once the host ends the draft, only the deck and the picks are left to see
  const ended = gameIsEnded(game);
  useEffect(() => {
    if (ended && endedHiddenTabs.includes(selectedTab))
      selectTab(RotoTabs.main);
  }, [ended, selectedTab, selectTab]);

  const deckBoard = selectedTab === RotoTabs.main ? TabLabels.main : TabLabels.side;
  const badges = {
    ...getTabBadges(player as PlayerFull),
    [RotoTabs.pool]: String(roto.unclaimedCount),
    [RotoTabs.queue]: props.queue.length
      ? String(props.queue.length)
      : undefined,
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
          hideTabs={ended ? endedHiddenTabs : undefined}
          badges={badges}
          tabClass={{ [RotoTabs.queue]: "lg:hidden" }}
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

      {selectedTab === RotoTabs.pool || selectedTab === RotoTabs.queue ? (
        // Side by side on wide screens, one tab at a time on narrow ones
        <div className="flex-grow flex gap-4 lg:items-start">
          <div
            className={`flex-grow min-w-0 flex flex-col ${selectedTab === RotoTabs.queue ? "hidden lg:flex" : ""}`}
          >
            <PoolBrowser roto={roto} seat={roto} cardOptions={cardOptions} />
          </div>
          <div
            className={`w-full lg:w-1/4 lg:min-w-72 shrink-0 lg:sticky lg:top-4 flex flex-col ${selectedTab === RotoTabs.pool ? "hidden lg:flex" : ""}`}
          >
            <QueuePanel
              slots={props.queue}
              cards={roto.poolById}
              pickInfo={roto.pickInfo}
              isTaken={roto.isTaken}
              canPickFromQueue={roto.canAct && !!roto.nextQueued}
              selectedSlot={roto.selectedSlot}
              onSelectSlot={roto.selectSlot}
              onChange={props.setQueue}
              onPickFromQueue={roto.pickFromQueue}
              onPeek={roto.setPeekId}
              cardOptions={cardOptions}
              // (The pool's list view has a preview panel beside it on wide
              // screens, unless nothing matches the filters)
              previewClass={
                roto.view === "list" && roto.visible.length ? "lg:hidden" : ""
              }
            />
          </div>
        </div>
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
      {roto.isMyTurn &&
        !roto.autopick &&
        !roto.paused &&
        (roto.countdown ?? Infinity) >= redTimerSeconds && (
          <ScreenOutline className="border-secondary border-opacity-60" />
        )}
    </GameBodyWrapper>
  );
}
