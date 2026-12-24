import type { CubeFile, GameOptions } from "types/setup";
import type { SetFile } from "../services/cubeFile.controller";
import FilePreview from "./FilePreview";
import FileInput from "components/base/common/FormElements/FileInput";
import RangeInput from "components/base/common/FormElements/RangeInput";
import Spinner from "components/base/common/Spinner";
import {
  FieldWrapper,
  InputWrapper,
  PlayersLabel,
  PicksLabel,
  PoolStatus,
  HelpButton,
  TimerLabel,
} from "../styles/FormStyles";
import { fileSettings, rotoTimerSeconds, setupLimits } from "assets/constants";
import { rotoTimerText, uploadHelp } from "assets/strings";

type Props = {
  options: GameOptions;
  file: CubeFile | null;
  fileLoading: boolean;
  setFile: SetFile;
  poolSize: number;
  picksNeeded: number;
  notEnoughCards: boolean;
  setOption: {
    players: (value: string) => void;
    pickCount: (value: string) => void;
    pickTimer: (value: string) => void;
  };
};

export default function RotoForm({
  options,
  setOption,
  file,
  fileLoading,
  setFile,
  poolSize,
  picksNeeded,
  notEnoughCards,
}: Props) {
  return (
    <InputWrapper>
      <FieldWrapper label="Options">
        <RangeInput
          caption={<PlayersLabel />}
          value={options.players}
          setValue={setOption.players}
          {...setupLimits.players}
        />
        <RangeInput
          caption={<PicksLabel />}
          value={options.pickCount}
          setValue={setOption.pickCount}
          {...setupLimits.pickCount}
          markerEvery={10}
        />
        <RangeInput
          caption={<TimerLabel />}
          value={options.pickTimer}
          setValue={setOption.pickTimer}
          min={0}
          max={rotoTimerSeconds.length - 1}
          keys={rotoTimerText}
          boxClass="w-16"
          wrapperClass="px-4 pb-4 w-full tooltip-bottom"
        />
      </FieldWrapper>

      <FieldWrapper label="Cube File">
        {!file && !fileLoading && <HelpButton tip={uploadHelp} />}
        {fileLoading ? (
          <Spinner />
        ) : file ? (
          <>
            <FilePreview file={file} clearFile={() => setFile(null)} />
            {!!file.data && (
              <PoolStatus
                size={poolSize}
                needed={picksNeeded}
                isShort={notEnoughCards}
              />
            )}
          </>
        ) : (
          <FileInput
            fileMimeType={fileSettings.type}
            helperText="DROP HERE"
            setFile={setFile}
          />
        )}
      </FieldWrapper>
    </InputWrapper>
  );
}
