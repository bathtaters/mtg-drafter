import type { GameProps } from "types/game";
import type { AlertsReturn } from "components/base/common/Alerts/alerts.hook";
import GameHeaderBase from "./GameHeaderBase";
import GameMenu from "./GameMenu";
import RotoHeaderSeats, { HeaderPlayerContainer } from "./RotoHeaderSeats";
import { PlayerContainerFull } from "../PlayerContainers/PlayerContainers";
import {
  RoundCounter,
  LowerContainer,
  PlayerSeperator,
} from "./GameHeaderStyles";
import useGameHeader from "./header.controller";
import { roundCounter } from "assets/strings";

export type Props = {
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
    roto,
    rotoStats,
    turnLabel,
  } = useGameHeader(game, players, playerIdx, isHost);

  if (!game) return <GameHeaderBase left={<div />} />;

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

          {roto ? (
            <RotoHeaderSeats roto={roto} {...playerProps} />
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
