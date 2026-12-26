import type { Dispatch, SetStateAction } from "react";
import type { Game, PlayerFull } from "types/game";
import type { AlertsReturn } from "components/base/common/Alerts/alerts.hook";
import { useLocalStorage } from "components/base/libs/storage";
import downloadDeck, {
  copyDeck,
  type DeckFormat,
} from "components/game/index/services/downloadDeck.controller";
import { copyDeckMessage } from "assets/strings";

export default function useExportModal({
  game,
  player,
  setOpen,
  notify,
}: ExportModalProps) {
  const [format, setFormat] = useLocalStorage<DeckFormat>("exportFormat");
  const [excludeBasics, setExcludeBasics] =
    useLocalStorage<boolean>("exportNoBasics");

  const deck = { game, player };
  const options = { format, excludeBasics };

  const handleDownload = () => {
    downloadDeck(deck, options);
    setOpen((st) => !st);
  };

  const handleCopy = () =>
    copyDeck(deck, options).then((result) => notify(copyDeckMessage[result]));

  const handleCancel = () => setOpen((st) => !st);

  return {
    format,
    setFormat,
    excludeBasics,
    setExcludeBasics,
    handleDownload,
    handleCopy,
    handleCancel,
  };
}

export type ExportModalProps = {
  game: Game;
  player: PlayerFull;
  isOpen: boolean;
  setOpen: Dispatch<SetStateAction<boolean>>;
  notify: AlertsReturn["newToast"];
};
