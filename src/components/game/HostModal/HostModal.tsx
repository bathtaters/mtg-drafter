import type { Game, BasicPlayer, Socket, PartialGame } from "types/game";
import { useState } from "react";
import { PlayerStatus } from "types/game";
import ModalWrapper, { ModalButton } from "components/base/common/Modal";
import Loader from "components/base/Loader";
import Moderation from "./HostModeration";
import PlayerEntry from "./PlayerEntry";
import RotoOrderControls from "./RotoOrderControls";
import ConfirmButton from "./ConfirmButton";
import PasswordForm from "components/base/common/FormElements/PasswordForm";
import { AlertsReturn } from "components/base/common/Alerts/alerts.hook";
import {
  TitlePauseContainer,
  TitleEditor,
  PauseButton,
  HostTimerInput,
  Collapser,
  PlayersWrapper,
  LockButton,
  linkClass,
  WatchersContainer,
  RotoPickButtonsContainer,
} from "./HostModalStyles";
import useHostController, {
  getRotoUndoData,
  getUndoData,
} from "./host.controller";
import { setupLimits } from "assets/constants";
import { rotoTimerText, undoPickText } from "assets/strings";
import { getRotoState, isRoto } from "../shared/roto.utils";
import { gameIsEnded } from "../shared/game.utils";
import CopyLink from "components/base/common/CopyLink";

type Props = {
  isOpen: boolean;
  setOpen: () => void;
  setLog?: () => void;
  game?: Game | PartialGame;
  players: BasicPlayer[];
  setOptions: Socket.SetOptions;
  pauseGame: Socket.PauseGame;
  renamePlayer: Socket.RenamePlayer;
  setStatus: Socket.SetStatus;
  setWatchPw: Socket.SetWatchPw;
  dropWatcher: Socket.DropWatcher;
  banSession: Socket.BanSession;
  undoPick: Socket.UndoPick;
  /** Rotisserie-only host actions */
  rotoTools?: {
    setOrder: Socket.SetOrder;
    setAutopick: Socket.SetAutopick;
    shuffleOrder: Socket.ShuffleOrder;
    forcePick: Socket.ForcePick;
  };
  notify: AlertsReturn["newToast"];
};

export default function HostModal({
  isOpen,
  setOpen,
  setLog,
  game,
  setOptions,
  pauseGame,
  players,
  renamePlayer,
  setStatus,
  setWatchPw,
  dropWatcher,
  banSession,
  undoPick,
  rotoTools,
  notify,
}: Props) {
  const {
    expanded,
    toggleExpand,
    timer,
    updateTimer,
    banned,
    banPlayer,
    watchers,
    locked,
    lockGame,
    title,
    setTitle,
    setHost,
    paused,
    copyProps,
  } = useHostController(game, setOptions, banSession);

  const roto =
    rotoTools && isRoto(game)
      ? { ...rotoTools, state: getRotoState(players, game) }
      : undefined;

  const currentName =
    (roto && players[roto.state.currentIdx]?.name) || "current player";

  const rotoUndo =
    roto?.state.picksMade && !gameIsEnded(game as Partial<Game>)
      ? getRotoUndoData(players, roto.state.picksMade)
      : undefined;

  // Booster/cube: the seat to undo
  const [selectedId, setSelectedId] = useState<string>();
  const undo = getUndoData(game as Partial<Game>, players, selectedId);

  return (
    <ModalWrapper
      isOpen={isOpen}
      setOpen={setOpen}
      title="Host Tools"
      buttons={
        <>
          {setLog && <ModalButton onClick={setLog}>View Log</ModalButton>}
          <ModalButton onClick={setOpen}>Close</ModalButton>
        </>
      }
    >
      <Loader data={game}>
        {/* GAME */}
        <Collapser
          label="Game"
          isOpen={expanded === 1}
          toggle={toggleExpand(1)}
        >
          <TitlePauseContainer>
            <TitleEditor
              value={title}
              onSubmit={setTitle}
              {...setupLimits.name}
            />

            <PauseButton
              label={paused ? "Resume Game" : "Pause Game"}
              value={paused}
              setValue={(val) => pauseGame(val)}
            />
          </TitlePauseContainer>

          {game && "timerBase" in game && (
            <HostTimerInput
              value={timer}
              setValue={updateTimer}
              {...(roto
                ? { ...setupLimits.rotoTimer, keys: rotoTimerText }
                : setupLimits.timer)}
            />
          )}

          {roto?.state.started && (
            <RotoPickButtonsContainer>
              {!roto.state.ended && (
                <ConfirmButton
                  confirmKey={roto.state.picksMade + 1}
                  label={`Force pick for ${currentName}`}
                  confirmLabel={`Click again to pick for ${currentName}`}
                  onConfirm={() => roto.forcePick(roto.state.picksMade + 1)}
                />
              )}
              {rotoUndo && (
                <ConfirmButton
                  confirmKey={`undo:${rotoUndo.pick}`}
                  label={rotoUndo.label}
                  confirmLabel={rotoUndo.confirm ?? rotoUndo.label}
                  disabled={rotoUndo.pick == null}
                  tooltip={undoPickText.rotoTip}
                  onConfirm={() =>
                    rotoUndo.pick != null && undoPick(rotoUndo.pick)
                  }
                />
              )}
            </RotoPickButtonsContainer>
          )}
        </Collapser>

        {/* PLAYERS */}
        <Collapser
          label="Players"
          isOpen={expanded === 2}
          toggle={toggleExpand(2)}
        >
          {roto && !roto.state.started && (
            <RotoOrderControls
              players={players}
              setOrder={roto.setOrder}
              shuffleOrder={roto.shuffleOrder}
            />
          )}
          <PlayersWrapper>
            {players.map((player) => (
              <PlayerEntry
                key={player.id}
                player={player}
                isHost={player.sessionId === (game as Game)?.hostId}
                renamePlayer={renamePlayer}
                setStatus={setStatus}
                setHost={setHost}
                setAutopick={roto?.setAutopick}
                selected={!roto && player.id === selectedId}
                onSelect={roto ? undefined : () => setSelectedId(player.id)}
              />
            ))}
          </PlayersWrapper>
          {!roto && (
            <ConfirmButton
              confirmKey={`${selectedId}:${undo.pick}`}
              label={undo.label}
              confirmLabel={undo.confirm ?? undo.label}
              disabled={undo.pick == null}
              onConfirm={() =>
                selectedId &&
                undo.pick != null &&
                undoPick(undo.pick, selectedId)
              }
            />
          )}

          <Moderation
            label="Moderation Controls"
            players={players}
            banned={banned}
            banOne={banPlayer}
            kickOne={(playerId) =>
              setStatus(playerId, PlayerStatus.leave, true)
            }
          >
            <LockButton locked={locked} onClick={() => lockGame(locked)} />
          </Moderation>
        </Collapser>

        {/* WATCHERS */}
        <Collapser
          label="Watchers"
          isOpen={expanded === 3}
          toggle={toggleExpand(3)}
        >
          <PasswordForm
            label="Watch Password"
            disabled={!game?.watchKey}
            btnLabel="Set"
            emptyBtn={game?.watchKey ? "Disable" : "Disabled"}
            placeholder={game?.watchKey ? "••••••••" : ""}
            onSubmit={setWatchPw}
            isCreate={true}
            heightClass="h-8"
            id="new-password"
          />

          <Moderation
            label="Active Watchers"
            players={watchers}
            kickOne={dropWatcher}
            banOne={banPlayer}
            setHost={setHost}
          />

          <WatchersContainer label="More Actions">
            <CopyLink
              className={linkClass}
              {...copyProps}
              notify={notify}
              tooltip=""
            >
              Copy Watch Link
            </CopyLink>
            <a className={linkClass} onClick={toggleExpand(2)}>
              View Ban List
            </a>
          </WatchersContainer>
        </Collapser>
      </Loader>
    </ModalWrapper>
  );
}
