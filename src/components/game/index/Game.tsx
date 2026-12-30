import type {
  Game,
  ServerProps,
  BasicLands,
  PartialGame,
  PlayerFull,
} from "types/game";
import GameHeader from "components/game/GameHeader/GameHeader";
import PlayerJoin from "components/game/PlayerJoin/PlayerJoin";
import GameBody from "components/game/GameBody/GameBody";
import RotoLayout from "components/game/RotoBody/RotoLayout";
import WatchBody from "../WatchBody/WatchBody";
import PlayerSidebar from "../PlayerSidebar/PlayerSidebar";
import LandsModal from "components/game/LandsModal/LandsModal";
import ExportModal from "components/game/ExportModal/ExportModal";
import HostModal from "components/game/HostModal/HostModal";
import GameLogModal from "components/game/GameLog/GameLogModal";
import Overlay from "components/base/common/Overlay";
import Spinner from "components/base/common/Spinner";
import Loader from "components/base/Loader";
import Footer from "components/base/Footer";
import {
  BodyWrapperStyle,
  SetPageTitle,
} from "components/base/styles/AppStyles";
import useGameController from "components/game/index/game.controller";
import { gameIsEnded } from "../shared/game.utils";
import { isRoto } from "../shared/roto.utils";
import { banMsg } from "assets/strings";

export default function Game(props: ServerProps) {
  const {
    game,
    player,
    players,
    playerIdx,
    isConnected,
    loadingPack,
    loadingAll,
    maxPackSize,
    sessionId,
    isBanned,
    isHost,
    hasJoined,
    hasViewed,
    sidebarVisible,
    landModal,
    hostModal,
    logModal,
    exportModal,
    holding,
    canAdvance,
    pack,
    packs,
    picks,
    clock,
    queue,
    pickAnswerRef,
    slots,
    gameLog,
    timer,
    socket,
    saveDeck,
    setSidebar,
    toggleLandModal,
    toggleHostModal,
    toggleLogModal,
    renamePlayer,
    setOptions,
    setLoadingAll,
    nextRound,
    pauseGame,
    pickCard,
    swapCard,
    setLands,
    setQueue,
    setOrder,
    setAutopick,
    shuffleOrder,
    forcePick,
    undoPick,
    setStatus,
    setWatchPw,
    dropWatcher,
    banSession,
    dropPlayer,
    onPackView,
    reload,
    startTimer,
    newError,
    newToast,
    newConfirm,
    ErrorComponent,
    ConfirmComponent,
    ToastComponent,
  } = useGameController(props);

  return (
    <>
      <SetPageTitle title={game?.name || ""} />

      <PlayerSidebar
        game={game}
        players={players}
        playerIdx={playerIdx}
        forceShow={isHost}
        holding={holding}
        packSize={maxPackSize}
        isOpen={sidebarVisible}
        setOpen={setSidebar}
      >
        {player && isRoto(game) ? (
          <RotoLayout
            game={game}
            player={player}
            players={players}
            packs={packs}
            picks={picks}
            clock={clock}
            queue={queue}
            setQueue={setQueue}
            loadingPack={!!loadingPack}
            pickCard={pickCard}
            swapCard={swapCard}
            setAutopick={setAutopick}
            notify={newToast}
            pickAnswerRef={pickAnswerRef}
            headerProps={{
              game,
              players,
              playerIdx,
              isHost,
              holding,
              packSize: maxPackSize,
              isConnected,
              openLands: toggleLandModal,
              openHost: toggleHostModal,
              renamePlayer,
              dropPlayer,
              saveDeck,
              notify: newToast,
            }}
            error={props.error || (isBanned && banMsg)}
            clickRoundBtn={canAdvance ? () => nextRound() : undefined}
            onLandClick={toggleLandModal}
            onExportClick={saveDeck}
            clickReload={reload}
          />
        ) : (
          <>
            <GameHeader
              game={game}
              players={players}
              playerIdx={playerIdx}
              isHost={isHost}
              holding={holding}
              packSize={maxPackSize}
              isConnected={isConnected}
              openLands={toggleLandModal}
              openHost={toggleHostModal}
              renamePlayer={renamePlayer}
              dropPlayer={dropPlayer}
              saveDeck={saveDeck}
              notify={newToast}
            />

            <BodyWrapperStyle>
              <Loader
                data={game || 404}
                message={props.error || (isBanned && banMsg)}
              >
                {player ? (
                  <GameBody
                    game={game as Game | PartialGame}
                    player={player}
                    sessionId={sessionId}
                    players={players}
                    isHost={isHost}
                    playerTimer={timer}
                    roundOver={player?.pick != null && player.pick > maxPackSize}
                    socket={socket.socket}
                    pack={pack}
                    packs={packs}
                    pickCard={pickCard}
                    swapCard={swapCard}
                    clickRoundBtn={canAdvance ? () => nextRound() : undefined}
                    onLandClick={toggleLandModal}
                    onExportClick={saveDeck}
                    clickReload={reload}
                    onPackView={onPackView}
                    onPackLoad={startTimer}
                    loadingPack={!!loadingPack}
                    notify={newToast}
                    newError={newError}
                  />
                ) : isHost ? (
                  <WatchBody
                    game={game}
                    packs={packs}
                    picks={picks}
                    clock={clock}
                    gameLog={gameLog}
                    socket={socket}
                    players={players}
                    sessionId={sessionId}
                    isHost={isHost}
                    hasJoined={hasJoined}
                    hasViewed={hasViewed}
                    onPackView={onPackView}
                    setSidebar={setSidebar}
                    setLoadingAll={setLoadingAll}
                    reload={reload}
                    newToast={newToast}
                    newError={newError}
                    clickRoundBtn={canAdvance ? () => nextRound() : undefined}
                  >
                    {isHost && !player && (
                      <PlayerJoin
                        title="Join Game As:"
                        slots={slots}
                        players={players}
                        hasViewed={hasViewed}
                        selectPlayer={setStatus}
                        game={game}
                      />
                    )}
                  </WatchBody>
                ) : (
                  /* Non-player / Non-host */
                  <PlayerJoin
                    title="Pick a Seat:"
                    slots={slots}
                    players={players}
                    hasViewed={hasViewed}
                    selectPlayer={setStatus}
                    game={game}
                  />
                )}
              </Loader>
            </BodyWrapperStyle>

            <Footer />
          </>
        )}
      </PlayerSidebar>

      {(!!loadingAll || !isConnected) && (
        <Overlay>
          <Spinner caption={!loadingAll ? "Reconnecting" : "Loading"} />
        </Overlay>
      )}

      {!!toggleLogModal && (
        <GameLogModal
          isOpen={logModal}
          setOpen={toggleLogModal}
          isHost={isHost}
          gameLog={gameLog}
          players={players}
          packs={packs}
          isRoto={isRoto(game)}
          gameEnded={gameIsEnded(game)}
        />
      )}

      {!!toggleLandModal && (
        <LandsModal
          isOpen={landModal}
          setOpen={toggleLandModal}
          basics={player?.basics as BasicLands}
          onSubmit={setLands}
          cards={player?.cards}
          notify={newToast}
        />
      )}

      {!!saveDeck && (
        <ExportModal
          isOpen={exportModal}
          setOpen={saveDeck}
          game={game as Game}
          player={player as PlayerFull}
          notify={newToast}
        />
      )}

      {!!toggleHostModal && (
        <HostModal
          isOpen={hostModal}
          setOpen={toggleHostModal}
          game={game}
          setOptions={setOptions}
          pauseGame={pauseGame}
          players={players}
          renamePlayer={renamePlayer}
          setStatus={setStatus}
          setWatchPw={setWatchPw}
          dropWatcher={dropWatcher}
          banSession={banSession}
          undoPick={undoPick}
          rotoTools={{ setOrder, setAutopick, shuffleOrder, forcePick }}
          confirm={newConfirm}
          setLog={toggleLogModal}
          notify={newToast}
        />
      )}

      <ConfirmComponent />
      <ErrorComponent />
      <ToastComponent />
    </>
  );
}
