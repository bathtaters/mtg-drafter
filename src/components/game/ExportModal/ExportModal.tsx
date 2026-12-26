import { Fragment } from "react";
import ModalWrapper, { ModalButton } from "components/base/common/Modal";
import Selector from "components/base/common/FormElements/Selector";
import ToggleSwitch from "components/base/common/FormElements/ToggleSwitch";
import type { DeckFormat } from "components/game/index/services/downloadDeck.controller";
import {
  exportSelectorStyle,
  exportToggleStyle,
  ExportModalStyle,
  ExportHintStyle,
  ExportLabelStyle,
  ExportTipStyle,
} from "./ExportModalStyles";
import useExportModal, { type ExportModalProps } from "./export.controller";
import { excludeBasicsTip, exportFormatHint } from "assets/strings";

export default function ExportModal(props: ExportModalProps) {
  const {
    format,
    setFormat,
    excludeBasics,
    setExcludeBasics,
    handleDownload,
    handleCopy,
    handleCancel,
  } = useExportModal(props);

  return (
    <ModalWrapper
      isOpen={props.isOpen}
      setOpen={props.setOpen}
      title="Export Deck"
      buttons={
        <>
          <ModalButton onClick={handleCopy}>Copy</ModalButton>
          <ModalButton onClick={handleDownload} className="btn-primary">
            Download
          </ModalButton>
          <ModalButton onClick={handleCancel}>Cancel</ModalButton>
        </>
      }
    >
      <ExportModalStyle>
        <div>
          <ExportLabelStyle htmlFor="export-format">Format</ExportLabelStyle>
          <Selector<DeckFormat>
            id="export-format"
            className={exportSelectorStyle}
            selected={format}
            setSelected={(key) => key && setFormat(key)}
          >
            <Fragment key="text">Card list (Text)</Fragment>
            <Fragment key="arena">MTG Arena</Fragment>
          </Selector>
          <ExportHintStyle>{exportFormatHint[format]}</ExportHintStyle>
        </div>

        <ToggleSwitch
          label={
            <ExportTipStyle tip={excludeBasicsTip}>
              Exclude drafted basic lands
            </ExportTipStyle>
          }
          value={excludeBasics}
          setValue={setExcludeBasics}
          wrapperClass={exportToggleStyle}
        />
      </ExportModalStyle>
    </ModalWrapper>
  );
}
