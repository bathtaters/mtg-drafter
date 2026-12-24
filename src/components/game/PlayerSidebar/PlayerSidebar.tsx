import type { Dispatch, ReactNode, SetStateAction } from "react";
import type { Game, GameProps } from "types/game";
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
  const rotoStats = isRoto(game) ? getRotoSeatStats(players, game) : undefined;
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
                hide={!forceShow && players.length < (roto ? 5 : 4)}
                active={isOpen}
                onClick={setOpen && (() => setOpen((show) => !show))}
              />
            )
          }
        >
          <Arrow isDown={snake ? true : passRight} />

          <PlayerListWrapper title={roto ? "Draft Order" : "Pick Order"}>
            {(snake?.seats ?? players.map((_, idx) => idx)).map((idx, pos) => (
              <PlayerContainerSmall
                player={players[idx]}
                key={snake ? pos : String(players[idx].id)}
                isHost={
                  "hostId" in game ? game.hostId === players[idx].sessionId : false
                }
                color={getPlayerColor(idx, playerIdx, oppIdx, game)}
                isBot={players[idx].sessionId === BOT}
                isActive={snake ? snake.activePos === pos : false}
                holding={holding[idx]}
                packSize={packSize}
                hideStats={hideStats}
                rotoStats={rotoStats?.[idx]}
                className="flex-shrink-0"
              />
            ))}
          </PlayerListWrapper>
        </SidebarContainer>
      }
    >
      {children}
    </SidebarDrawerStyle>
  );
}
