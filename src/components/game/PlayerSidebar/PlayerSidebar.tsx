import type { Dispatch, ReactNode, SetStateAction } from "react";
import type { GameProps } from "types/game";
import { PlayerContainerSmall } from "../PlayerContainers/PlayerContainers";
import {
  Arrow,
  PlayerListWrapper,
  SidebarContainer,
  SidebarDrawerStyle,
  SidebarButton,
} from "./PlayerSidebarStyles";
import usePlayerSidebar, { getPlayerColor } from "./playersidebar.controller";
import {
  getRotoSeatStats,
  getRotoState,
  getSnakeOrder,
  isRoto,
} from "../shared/roto.utils";
import { BOT } from "assets/constants";

type Props = {
  game?: GameProps["options"];
  players: GameProps["players"];
  playerIdx: number;
  forceShow?: boolean;
  holding: number[];
  packSize: number;
  isOpen: boolean;
  setOpen?: Dispatch<SetStateAction<boolean>>;
  children?: ReactNode;
};

export default function PlayerSidebar({
  game,
  players,
  playerIdx,
  forceShow,
  holding,
  packSize,
  isOpen,
  setOpen,
  children,
}: Props) {
  const { oppIdx, hideStats, passRight } = usePlayerSidebar(
    game,
    players,
    playerIdx
  );

  if (!game) return <div>{children}</div>;

  // Rotisserie: show who's on the clock instead of pack-passing stats
  const roto = isRoto(game) ? getRotoState(players, game) : undefined;
  const rotoStats =
    roto && isRoto(game) ? getRotoSeatStats(players, game, roto) : undefined;
  // Rotisserie lists a full lap of the snake (A B C D D C B A)
  const snake = roto && getSnakeOrder(roto, players.length);

  return (
    <SidebarDrawerStyle
      isOpen={isOpen}
      overlayClick={setOpen && (() => setOpen(false))}
      sidebarContent={
        <SidebarContainer
          isOpen={isOpen}
          button={
            playerIdx < 0 && !forceShow ? undefined : (
              <SidebarButton
                hide={!forceShow && !roto && players.length < 4}
                active={isOpen}
                onClick={setOpen && (() => setOpen((show) => !show))}
              />
            )
          }
        >
          <Arrow isDown={!!snake || passRight} />

          <PlayerListWrapper title={roto ? "Draft Order" : "Pick Order"}>
            {(snake?.seats ?? players.map((_, idx) => idx)).map((idx, pos) => {
              const player = players[idx];
              return (
                <PlayerContainerSmall
                  player={player}
                  key={snake ? pos : String(player.id)}
                  isHost={
                    "hostId" in game ? game.hostId === player.sessionId : false
                  }
                  color={getPlayerColor(idx, playerIdx, oppIdx, game)}
                  isBot={player.sessionId === BOT}
                  isActive={snake?.activePos === pos}
                  holding={holding[idx]}
                  packSize={packSize}
                  hideStats={hideStats}
                  rotoStats={rotoStats?.[idx]}
                  className="flex-shrink-0"
                />
              );
            })}
          </PlayerListWrapper>
        </SidebarContainer>
      }
    >
      {children}
    </SidebarDrawerStyle>
  );
}
