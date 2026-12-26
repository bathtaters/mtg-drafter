import type { CubeFile, GameOptions } from "types/setup";
import type { SetFile } from "../services/cubeFile.controller";
import CubeFileField from "./CubeFileField";
import RangeInput from "components/base/common/FormElements/RangeInput";
import {
  FieldWrapper,
  InputWrapper,
  PlayersLabel,
  PicksLabel,
  PoolStatus,
  TimerLabel,
} from "../styles/FormStyles";
import { setupLimits } from "assets/constants";
import { rotoTimerText } from "assets/strings";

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
          {...setupLimits.rotoTimer}
          keys={rotoTimerText}
          boxClass="w-16"
          wrapperClass="px-4 pb-4 w-full tooltip-bottom"
        />
      </FieldWrapper>

      <CubeFileField file={file} fileLoading={fileLoading} setFile={setFile}>
        {!!file?.data && (
          <PoolStatus
            size={poolSize}
            needed={picksNeeded}
            isShort={notEnoughCards}
          />
        )}
      </CubeFileField>
    </InputWrapper>
  );
}
