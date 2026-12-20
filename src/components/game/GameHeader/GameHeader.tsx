import type { Game, GameProps, GameStatus } from "types/game";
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
} from "./GameHeaderStyles";
import { getPlayerColor } from "../PlayerSidebar/playersidebar.controller";
import { getRotoState, getUpNextIdx, isRoto } from "../shared/roto.utils";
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
  const roto = isRoto(game) ? getRotoState(players, game as Game) : undefined;
  const upNextIdx = roto ? getUpNextIdx(roto, players.length) : -1;
  const around = roto
    ? { prev: undefined, next: undefined, opp: undefined }
    : indexes;

  const playerProps = {
    game,
    players,
    gameStatus,
    holding,
    packSize,
    playerIdx,
    opp: indexes?.opp,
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
          label={roundCounter(gameStatus, game, !showDetail)}
          status={gameStatus}
        />
      }
    >
      {indexes && around && (
        <LowerContainer>
          <HeaderPlayerContainer idx={around.prev} {...playerProps} />
          {around.prev != null && <PlayerSeperator passRight={isRight} />}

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
            className={players.length > 1 ? "sm:flex-grow" : "min-w-96"}
          />

          {roto && roto.currentIdx >= 0 && roto.currentIdx !== playerIdx && (
            <>
              <PlayerSeperator alt="⏱" />
              <HeaderPlayerContainer
                idx={roto.currentIdx}
                isActive={true}
                hideStats={true}
                {...playerProps}
              />
            </>
          )}
          {roto &&
            upNextIdx >= 0 &&
            upNextIdx !== playerIdx &&
            upNextIdx !== roto.currentIdx /* (a snake turn: same seat twice) */ && (
            <>
              <PlayerSeperator alt="⏭" />
              <HeaderPlayerContainer
                idx={upNextIdx}
                hideStats={true}
                {...playerProps}
              />
            </>
          )}

          {around.next != null && (
            <PlayerSeperator
              passRight={isRight}
              bothWays={around.prev == null}
            />
          )}
          <HeaderPlayerContainer idx={around.next} {...playerProps} />

          {![undefined, around.prev, around.next].includes(around.opp) && (
            <>
              <PlayerSeperator
                passRight={players.length === 4 ? isRight : undefined}
                alt="..."
              />
              <HeaderPlayerContainer
                idx={around.opp}
                isOpp={true}
                {...playerProps}
              />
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
};
