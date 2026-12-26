import type { GameProps, GameStatus } from "types/game";
import type { RotoState } from "types/roto";
import { PlayerContainerSmall } from "../PlayerContainers/PlayerContainers";
import { SeatLabel } from "./GameHeaderStyles";
import { getPlayerColor } from "../PlayerSidebar/playersidebar.controller";
import { type RotoSeatStats, getUpNextIdx } from "../shared/roto.utils";
import { BOT } from "assets/constants";

export const HeaderPlayerContainer = ({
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
      hideStats={gameStatus === "end" || gameStatus === "start"}
      rotoStats={rotoStats?.[idx]}
      className={`flex-grow hidden ${isOpp ? "lg:grid" : "sm:grid"}`}
    />
  );

export type PlayerContainerProps = {
  game: NonNullable<GameProps["options"]>;
  players: GameProps["players"];
  gameStatus?: GameStatus;
  holding: number[];
  packSize: number;
  playerIdx: number;
  opp?: number;
  idx?: number;
  isOpp?: boolean;
  isActive?: boolean;
  rotoStats?: RotoSeatStats[];
};

/** Rotisserie has no neighbors to pass to: small drafts list every other
 *  seat, bigger ones who's on the clock and who's next. */
export default function RotoHeaderSeats({
  roto,
  ...playerProps
}: PlayerContainerProps & { roto: RotoState }) {
  const { players, playerIdx } = playerProps;
  if (players.length <= 4)
    return players.map(
      (_, idx) =>
        idx !== playerIdx && (
          <HeaderPlayerContainer
            key={idx}
            idx={idx}
            isActive={idx === roto.currentIdx}
            {...playerProps}
          />
        ),
    );

  const upNextIdx = getUpNextIdx(roto, players.length);
  return (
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
            <HeaderPlayerContainer idx={upNextIdx} {...playerProps} />
          </SeatLabel>
        )}
    </>
  );
}
