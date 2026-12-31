import type { Dispatch, SetStateAction } from "react";
import type { GameCardFull } from "types/game";
import type { QueueSlot } from "types/roto";
import type { AlertsReturn } from "components/base/common/Alerts/alerts.hook";
import { useEffect, useState } from "react";
import ModalWrapper, { ModalButton } from "components/base/common/Modal";
import downloadTextFile from "components/base/libs/download";
import { copyRichText } from "components/base/libs/share";
import { ExportHintStyle } from "../../ExportModal/ExportModalStyles";
import { parseQueueText, queueToText } from "./queueText.utils";
import {
  copyQueueMessage,
  queueSkippedMessage,
  queueTextHint,
} from "assets/strings";

type Props = {
  isOpen: boolean;
  setOpen: Dispatch<SetStateAction<boolean>>;
  slots: QueueSlot[];
  cards: Map<string, GameCardFull>;
  isTaken: (cardId: string) => boolean;
  onImport: (slots: QueueSlot[]) => void;
  notify: AlertsReturn["newToast"];
  /** Download name (without extension) */
  filename: string;
};

/** The queue as editable text: copy or download it, or import it back. */
export default function QueueTextModal({
  isOpen,
  setOpen,
  slots,
  cards,
  isTaken,
  onImport,
  notify,
  filename,
}: Props) {
  const [text, setText] = useState("");

  // (Fresh from the queue each time it opens)
  useEffect(() => {
    if (isOpen) setText(queueToText(slots, cards));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const close = () => setOpen(false);

  const handleCopy = () =>
    copyRichText(text).then((result) => notify(copyQueueMessage[result]));

  const handleDownload = () => downloadTextFile(filename, text);

  const handleImport = () => {
    const {
      slots: next,
      unknown,
      taken,
    } = parseQueueText(text, cards, isTaken);
    onImport(next);
    const skipped = queueSkippedMessage(unknown, taken);
    notify(
      skipped
        ? { message: `Queue imported. ${skipped}`, theme: "warning" }
        : { message: "Queue imported", theme: "info" },
    );
    close();
  };

  return (
    <ModalWrapper
      isOpen={isOpen}
      setOpen={setOpen}
      title="Import / Export Queue"
      buttons={
        <>
          <ModalButton onClick={handleCopy}>Copy</ModalButton>
          <ModalButton onClick={handleDownload}>Download</ModalButton>
          <ModalButton onClick={handleImport} className="btn-primary">
            Import
          </ModalButton>
          <ModalButton onClick={close}>Cancel</ModalButton>
        </>
      }
    >
      <textarea
        aria-label="Queue as text"
        className="textarea textarea-bordered w-full font-mono text-sm"
        rows={10}
        spellCheck={false}
        value={text}
        onChange={(ev) => setText(ev.target.value)}
      />
      <ExportHintStyle>{queueTextHint}</ExportHintStyle>
    </ModalWrapper>
  );
}
