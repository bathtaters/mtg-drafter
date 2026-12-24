import type { GameProps, GameStatus } from "types/game";
import type { AlertsReturn } from "components/base/common/Alerts/alerts.hook";
import GameHeaderBase from "./GameHeaderBase";
import GameMenu from "./GameMenu";
import {
  PlayerContainerFull,
  PlayerContainerSmall,
} from "../PlayerContainers/PlayerContainers";
import {
  RoundCounter,
  LowerContainer,
  PlayerSeperator,
  SeatLabel,
} from "./GameHeaderStyles";
import { getPlayerColor } from "../PlayerSidebar/playersidebar.controller";
import {
  getRotoSeatStats,
  getRotoState,
  type RotoSeatStats,
  getUpNextIdx,
  isAutopicking,
  isRoto,
} from "../shared/roto.utils";
import { getTurnLabel } from "../RotoBody/turn.utils";
import useGameHeader from "./header.controller";
import { roundCounter } from "assets/strings";
import { BOT } from "assets/constants";

type Props = {
  game?: GameProps["options"];
  players: GameProps["players"];
  playerIdx: number;
  isHost: boolean;
  holding: number[];
  packSize: number;
  isConnected: boolean;
  notify: AlertsReturn["newToast"];
  saveDeck?: () => void;
  dropPlayer?: () => void;
  openLands?: () => void;
  openHost?: () => void;
  renamePlayer: (name: string) => void;
};

export default function GameHeader({
  game,
  players,
  playerIdx,
  isHost,
  holding,
  packSize,
  isConnected,
  notify,
  renamePlayer,
  ...menuProps
}: Props) {
  const {
    gameStatus,
    isRight,
    indexes,
    showDetail,
    copyProps,
    hideStats,
    showMenu,
    editingName,
    setEditingName,
    enableEdit,
  } = useGameHeader(game, players, playerIdx, isHost);

  if (!game) return <GameHeaderBase left={<div />} />;

  // Rotisserie has no neighbors to pass to: show who's on the clock and who's next
  const roto = isRoto(game) ? getRotoState(players, game) : undefined;
  const upNextIdx = roto ? getUpNextIdx(roto, players.length) : -1;
  const rotoStats = isRoto(game) ? getRotoSeatStats(players, game) : undefined;
  // Small drafts list every seat; bigger ones just who's up now and next
  const showAllSeats = !!roto && players.length <= 4;
  const turnLabel =
    roto && isRoto(game) && showDetail
      ? getTurnLabel(
          roto,
          game.roundCount,
          players[roto.currentIdx]?.name,
          roto.currentIdx === playerIdx,
          !!players[roto.currentIdx] && isAutopicking(players[roto.currentIdx]),
        )
      : "";

  const playerProps = {
    game,
    players,
    gameStatus,
    holding,
    packSize,
    playerIdx,
    opp: indexes?.opp,
    rotoStats,
  };

  return (
    <GameHeaderBase
      {...copyProps}
      notify={notify}
      title={game.name}
      left={
        showDetail && (
          <GameMenu forceShow={showMenu} editName={enableEdit} {...menuProps} />
        )
      }
      right={
        <RoundCounter
          label={turnLabel || roundCounter(gameStatus, game, !showDetail)}
          status={gameStatus}
          emphasis={!!turnLabel && roto?.currentIdx === playerIdx}
          wrap={!!turnLabel}
        />
      }
    >
      {indexes && (
        <LowerContainer>
          {!roto && (
            <>
              <HeaderPlayerContainer idx={indexes.prev} {...playerProps} />
              {indexes.prev != null && <PlayerSeperator passRight={isRight} />}
            </>
          )}

          <PlayerContainerFull
            player={players[playerIdx]}
            holding={holding[playerIdx]}
            packSize={packSize}
            isHost={!!menuProps.openHost}
            isBye={!roto && players.length > 1 && indexes.opp == null}
            isConnected={isConnected}
            isEditing={editingName}
            setEditing={setEditingName}
            renamePlayer={renamePlayer}
            hideStats={hideStats}
            rotoStats={rotoStats?.[playerIdx]}
            className={players.length > 1 ? "sm:flex-grow" : "min-w-96"}
          />

          {showAllSeats ? (
            players.map(
              (_, idx) =>
                idx !== playerIdx && (
                  <HeaderPlayerContainer
                    key={idx}
                    idx={idx}
                    isActive={idx === roto?.currentIdx}
                    {...playerProps}
                  />
                ),
            )
          ) : roto ? (
            <>
              {roto.currentIdx >= 0 && roto.currentIdx !== playerIdx && (
                <SeatLabel label="On the clock">
                  <HeaderPlayerContainer
                    idx={roto.currentIdx}
                    isActive
                    {...playerProps}
                  />
                </SeatLabel>
              )}
              {/* (In a snake the same seat can pick twice in a row) */}
              {upNextIdx >= 0 &&
                upNextIdx !== playerIdx &&
                upNextIdx !== roto.currentIdx && (
                  <SeatLabel label="Next">
                    <HeaderPlayerContainer
                      idx={upNextIdx}
                      {...playerProps}
                    />
                  </SeatLabel>
                )}
            </>
          ) : (
            <>
              {indexes.next != null && (
                <PlayerSeperator
                  passRight={isRight}
                  bothWays={indexes.prev == null}
                />
              )}
              <HeaderPlayerContainer idx={indexes.next} {...playerProps} />

              {![undefined, indexes.prev, indexes.next].includes(indexes.opp) && (
                <>
                  <PlayerSeperator
                    passRight={players.length === 4 ? isRight : undefined}
                    alt="..."
                  />
                  <HeaderPlayerContainer
                    idx={indexes.opp}
                    isOpp={true}
                    {...playerProps}
                  />
                </>
              )}
            </>
          )}
        </LowerContainer>
      )}
    </GameHeaderBase>
  );
}

const HeaderPlayerContainer = ({
  game,
  players,
  gameStatus,
  holding,
  packSize,
  playerIdx,
  opp,
  idx,
  isOpp,
  isActive,
  hideStats,
  rotoStats,
}: PlayerContainerProps) =>
  idx != null && (
    <PlayerContainerSmall
      player={players[idx]}
      isActive={isActive}
      isHost={"hostId" in game ? game.hostId === players[idx].sessionId : false}
      color={getPlayerColor(idx, playerIdx, opp, game)}
      isBot={players[idx].sessionId === BOT}
      holding={holding[idx]}
      packSize={packSize}
      hideStats={
        hideStats || gameStatus === "end" || gameStatus === "start"
      }
      rotoStats={idx == null ? undefined : rotoStats?.[idx]}
      className={`flex-grow hidden ${isOpp ? "lg:grid" : "sm:grid"}`}
    />
  );

type PlayerContainerProps = {
  game: NonNullable<Props["game"]>;
  players: Props["players"];
  gameStatus?: GameStatus;
  holding: number[];
  packSize: number;
  playerIdx: number;
  opp?: number;
  idx?: number;
  isOpp?: boolean;
  isActive?: boolean;
  hideStats?: boolean;
  rotoStats?: RotoSeatStats[];
};
