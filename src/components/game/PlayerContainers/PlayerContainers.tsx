import type { BasicPlayer } from "types/game";
import PlayerContainerStyle, { ColorTheme } from "./PlayerContainerStyle";
import {
  EmptyPlayerContainer,
  StatsStyle,
  PlayerNameEditor,
  UserHeader,
  FullStatsWrapper,
  FullStatsDivider,
  YourTurnStat,
} from "./PlayerContainerElemStyles";
import type { RotoSeatStats } from "../shared/roto.utils";
import { setupLimits } from "assets/constants";

/** Picks until your turn: "now" when on the clock, "-" when there are no more */
const upInText = (upIn: number) => (upIn < 0 ? undefined : upIn || "now");

export const PlayerContainerSmall = ({
  player,
  holding,
  packSize,
  color,
  isBot,
  isHost,
  isActive,
  hideStats,
  rotoStats,
  className,
}: ContainerSmallProps) => (
  <PlayerContainerStyle
    title={player.name}
    isMini={true}
    disconnected={!player.sessionId}
    color={color}
    isBot={isBot}
    isHost={isHost}
    isActive={isActive}
    className={className}
  >
    {hideStats ? (
      <StatsStyle />
    ) : rotoStats ? (
      <>
        <StatsStyle isMini={true} type="drafted" count={rotoStats.drafted} />
        <StatsStyle
          isMini={true}
          type="autopick"
          count={isBot || player.autopick ? "On" : "Off"}
        />
      </>
    ) : (
      <>
        <StatsStyle
          isMini={true}
          type="pick"
          count={
            !player.pick || player.pick > packSize ? undefined : player.pick
          }
        />
        <StatsStyle
          isMini={true}
          type="holding"
          count={typeof holding === "number" ? Math.max(holding, 0) : holding}
        />
      </>
    )}
  </PlayerContainerStyle>
);

export const PlayerContainerFull = ({
  player,
  holding,
  packSize,
  isHost,
  hideStats,
  isBye,
  isConnected,
  isEditing,
  setEditing,
  renamePlayer,
  rotoStats,
  className,
}: ContainerFullProps) => {
  if (!player) return <EmptyPlayerContainer className={className} />;

  return (
    <PlayerContainerStyle
      color="self"
      isHost={isHost}
      isActive={rotoStats?.upIn === 0}
      className={className}
      title={
        <PlayerNameEditor
          value={player.name || "Player"}
          {...setupLimits.name}
          isEditing={isEditing}
          setEditing={setEditing}
          onSubmit={renamePlayer}
        />
      }
      header={
        <UserHeader isHost={isHost} isBye={isBye} isConnected={isConnected} />
      }
      subtitle={
        <FullStatsWrapper>
          {hideStats ? (
            <span />
          ) : rotoStats ? (
            <>
              <StatsStyle type="drafted" count={rotoStats.drafted} />
              <FullStatsDivider />
              {rotoStats.upIn === 0 ? (
                <YourTurnStat />
              ) : (
                <StatsStyle type="upIn" count={upInText(rotoStats.upIn)} />
              )}
            </>
          ) : (
            <>
              <StatsStyle
                type="pick"
                count={
                  !player.pick || player.pick > packSize
                    ? undefined
                    : player.pick
                }
              />
              <FullStatsDivider />
              <StatsStyle
                type="holding"
                count={
                  typeof holding === "number" ? Math.max(holding, 0) : holding
                }
              />
            </>
          )}
        </FullStatsWrapper>
      }
    />
  );
};

interface ContainerProps {
  player: BasicPlayer;
  isHost: boolean;
  packSize: number;
  holding?: number;
  hideStats: boolean;
  /** Rotisserie: show cards drafted / picks until their turn instead of pick / holding */
  rotoStats?: RotoSeatStats;
  className?: string;
}

interface ContainerFullProps extends ContainerProps {
  isBye: boolean;
  isConnected: boolean;
  isEditing: boolean;
  setEditing?: (isEditing: boolean) => void;
  renamePlayer: (name: string) => void;
}
interface ContainerSmallProps extends ContainerProps {
  color?: ColorTheme;
  isBot?: boolean;
  isActive?: boolean;
}
