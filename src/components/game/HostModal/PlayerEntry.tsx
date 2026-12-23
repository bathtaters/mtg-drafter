import type { BasicPlayer, Socket } from "types/game";
import { PlayerWrapper, NameEditor, PlayerButton } from "./HostModalStyles";
import { getPlayerButtonData, type SetHost } from "./host.controller";
import { BOT, setupLimits } from "assets/constants";

type Props = {
  player: BasicPlayer;
  isHost: boolean;
  renamePlayer: Socket.RenamePlayer;
  setStatus: Socket.SetStatus;
  setHost: SetHost;
  /** Rotisserie: the seat's autopick mode (bots always autopick) */
  setAutopick?: Socket.SetAutopick;
};

export default function PlayerEntry({
  player,
  isHost,
  renamePlayer,
  setStatus,
  setHost,
  setAutopick,
}: Props) {
  const buttonData = getPlayerButtonData(
    player.id,
    player.sessionId,
    isHost,
    setStatus,
    setHost
  );

  return (
    <PlayerWrapper>
      <PlayerButton {...buttonData} />
      {setAutopick && (
        <PlayerButton
          icon="autopick"
          active={!!player.autopick || player.sessionId === BOT}
          tooltip={
            player.sessionId === BOT
              ? "Bots always autopick"
              : player.autopick
                ? "Autopick on"
                : "Autopick off"
          }
          action={
            !player.sessionId || player.sessionId === BOT
              ? undefined
              : () => setAutopick(player.id, !player.autopick, true)
          }
        />
      )}

      <NameEditor
        value={player.name || ""}
        onSubmit={(name) => renamePlayer(name, player.id, true)}
        {...setupLimits.name}
      />
    </PlayerWrapper>
  );
}
