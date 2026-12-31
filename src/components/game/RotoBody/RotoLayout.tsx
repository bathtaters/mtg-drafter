import type { ComponentProps, MouseEventHandler } from "react";
import { useEffect, useState } from "react";
import GameHeader from "../GameHeader/GameHeader";
import Footer from "components/base/Footer";
import Loader from "components/base/Loader";
import { BodyWrapperStyle } from "components/base/styles/AppStyles";
import { useLocalStorage } from "components/base/libs/storage";
import RotoBody from "./RotoBody";
import PickBar from "./PickBar/PickBar";
import QueueDrawer from "./Queue/QueueDrawer";
import QueuePanel from "./Queue/QueuePanel";
import QueueTextModal from "./Queue/QueueTextModal";
import useRotoController, { type RotoArgs } from "./roto.controller";
import { gameIsEnded } from "../shared/game.utils";

type Props = RotoArgs & {
  headerProps: ComponentProps<typeof GameHeader>;
  /** Shown instead of the body when the game can't be loaded */
  error?: string | false;
  clickRoundBtn?: () => void;
  onLandClick?: MouseEventHandler;
  onExportClick?: MouseEventHandler;
  clickReload?: () => void;
};

/** A seated rotisserie player's page: the header and body, with the queue
 *  in a drawer on the left. */
export default function RotoLayout({
  headerProps,
  error,
  clickRoundBtn,
  onLandClick,
  onExportClick,
  clickReload,
  ...args
}: Props) {
  const roto = useRotoController(args);
  const { game, player, players, notify, queue } = args;
  const ended = gameIsEnded(game);

  // Remembered, but narrow screens (where it covers the page) start closed
  const [queueOpen, setQueueOpen, showQueue] = useLocalStorage<boolean>("rotoQueueOpen");
  useEffect(() => {
    if (!window.matchMedia("(min-width: 1280px)").matches) showQueue(false); // (Tailwind's xl)
  }, [showQueue]);

  const [textModal, setTextModal] = useState(false);

  const panel = (
    <QueuePanel
      slots={queue}
      cards={roto.poolById}
      pickInfo={roto.pickInfo}
      isTaken={roto.isTaken}
      canPickFromQueue={roto.canAct && !!roto.nextQueued}
      selectedSlot={roto.selectedSlot}
      onSelectSlot={roto.selectSlot}
      onChange={args.setQueue}
      onPickFromQueue={roto.pickFromQueue}
      onPeek={roto.setPeekId}
      onClose={() => setQueueOpen(false)}
      onOpenText={() => setTextModal(true)}
      cardOptions={roto.cardOptions}
      // (The pool's list view has a preview panel beside it on wide
      // screens, unless nothing matches the filters)
      previewClass={
        roto.view === "list" && roto.visible.length ? "lg:hidden" : ""
      }
    />
  );

  const page = (
    <>
      <GameHeader
        {...headerProps}
        seats={
          <PickBar
            players={players}
            picks={args.picks}
            cards={roto.poolById}
            roundCount={game.roundCount}
            state={roto.state}
            selfId={player.id}
            cardOptions={roto.cardOptions}
            className="hidden md:block"
          />
        }
      />
      <BodyWrapperStyle>
        <Loader data={game || 404} message={error}>
          <RotoBody
            roto={roto}
            game={game}
            player={player}
            players={players}
            picks={args.picks}
            queue={queue}
            loadingPack={args.loadingPack}
            notify={notify}
            clickRoundBtn={clickRoundBtn}
            onLandClick={onLandClick}
            onExportClick={onExportClick}
            clickReload={clickReload}
          />
        </Loader>
      </BodyWrapperStyle>
      <Footer />
    </>
  );

  return (
    <>
      <QueueDrawer
        isOpen={queueOpen}
        setOpen={setQueueOpen}
        count={queue.length}
        panel={panel}
        // (Once the host ends the draft there's nothing left to queue)
        disabled={ended}
      >
        {page}
      </QueueDrawer>

      <QueueTextModal
        isOpen={textModal && !ended}
        setOpen={setTextModal}
        slots={queue}
        cards={roto.poolById}
        isTaken={roto.isTaken}
        onImport={args.setQueue}
        notify={notify}
        filename={`${player.name || "Player"} - ${game.name || "Draft"} Queue`}
      />
    </>
  );
}
