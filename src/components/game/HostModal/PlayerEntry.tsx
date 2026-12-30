import type { BasicPlayer, Socket } from "types/game";
import { PlayerWrapper, NameEditor, PlayerButton } from "./HostModalStyles";
import {
  getAutopickButtonData,
  getPlayerButtonData,
  type PlayerButtonData,
  type SetHost,
} from "./host.controller";
import { seatName } from "../shared/roto.utils";
import { setupLimits } from "assets/constants";

type Props = {
  player: BasicPlayer;
  isHost: boolean;
  renamePlayer: Socket.RenamePlayer;
  setStatus: Socket.SetStatus;
  setHost: SetHost;
  /** Rotisserie: the seat's autopick mode (bots always autopick) */
  setAutopick?: Socket.SetAutopick;
  /** Booster/cube: undo last pick */
  undo?: PlayerButtonData;
};

export default function PlayerEntry({
  player,
  isHost,
  renamePlayer,
  setStatus,
  setHost,
  setAutopick,
  undo,
}: Props) {
  const buttonData = getPlayerButtonData(
    player.id,
    player.sessionId,
    isHost,
    setStatus,
    (hostId) => setHost(hostId, seatName(player.name, player.index)),
  );

  return (
    <PlayerWrapper>
      <PlayerButton {...buttonData} />
      {setAutopick && (
        <PlayerButton {...getAutopickButtonData(player, setAutopick)} />
      )}
      {undo && <PlayerButton {...undo} />}

      <NameEditor
        value={player.name || ""}
        onSubmit={(name) => renamePlayer(name, player.id, true)}
        {...setupLimits.name}
      />
    </PlayerWrapper>
  );
}
