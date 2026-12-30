import type { BasicPlayer, Socket } from "types/game";
import { PlayerWrapper, NameEditor, PlayerButton } from "./HostModalStyles";
import {
  getAutopickButtonData,
  getPlayerButtonData,
  type SetHost,
} from "./host.controller";
import { setupLimits } from "assets/constants";

type Props = {
  player: BasicPlayer;
  isHost: boolean;
  renamePlayer: Socket.RenamePlayer;
  setStatus: Socket.SetStatus;
  setHost: SetHost;
  /** Rotisserie: the seat's autopick mode (bots always autopick) */
  setAutopick?: Socket.SetAutopick;
  /** Booster/cube: undo seat selection */
  selected?: boolean;
  onSelect?: () => void;
};

export default function PlayerEntry({
  player,
  isHost,
  renamePlayer,
  setStatus,
  setHost,
  setAutopick,
  selected,
  onSelect,
}: Props) {
  const buttonData = getPlayerButtonData(
    player.id,
    player.sessionId,
    isHost,
    setStatus,
    setHost,
  );

  return (
    <PlayerWrapper selected={selected} onClick={onSelect}>
      <PlayerButton {...buttonData} />
      {setAutopick && (
        <PlayerButton {...getAutopickButtonData(player, setAutopick)} />
      )}

      <NameEditor
        value={player.name || ""}
        onSubmit={(name) => renamePlayer(name, player.id, true)}
        {...setupLimits.name}
      />
    </PlayerWrapper>
  );
}
