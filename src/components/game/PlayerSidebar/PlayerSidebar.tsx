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
          <Arrow isDown={passRight} />

          <PlayerListWrapper title={roto ? "Draft Order" : "Pick Order"}>
            {players.map((play, idx) => (
              <PlayerContainerSmall
                player={play}
                key={String(play.id)}
                isHost={
                  "hostId" in game ? game.hostId === play.sessionId : false
                }
                color={getPlayerColor(idx, playerIdx, oppIdx, game)}
                isBot={play.sessionId === BOT}
                isActive={roto?.currentIdx === idx}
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
