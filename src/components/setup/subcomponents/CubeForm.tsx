import type { CubeFile, GameOptions } from "types/setup";
import type { SetFile } from "../services/cubeFile.controller";
import CubeFileField from "./CubeFileField";
import RangeInput from "components/base/common/FormElements/RangeInput";
import {
  FieldWrapper,
  InputWrapper,
  PlayersLabel,
  PacksLabel,
  PackSizeLabel,
  TimerLabel,
} from "../styles/FormStyles";
import { setupLimits } from "assets/constants";
import { timerText } from "assets/strings";

type Props = {
  options: GameOptions;
  file: CubeFile | null;
  fileLoading: boolean;
  setFile: SetFile;
  setOption: {
    players: (value: string) => void;
    timer: (value: string) => void;
    packs: (value: string) => void;
    packSize: (value: string) => void;
  };
};

export default function CubeForm({
  options,
  setOption,
  file,
  fileLoading,
  setFile,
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
          caption={<PacksLabel />}
          value={options.packs}
          setValue={setOption.packs}
          {...setupLimits.packs}
        />
        <RangeInput
          caption={<PackSizeLabel />}
          value={options.packSize}
          setValue={setOption.packSize}
          {...setupLimits.packSize}
        />
        <RangeInput
          caption={<TimerLabel />}
          value={options.timer}
          setValue={setOption.timer}
          {...setupLimits.timer}
          keys={timerText}
          boxClass="w-16"
          wrapperClass="px-4 pb-4 w-full tooltip-bottom"
        />
      </FieldWrapper>

      <CubeFileField file={file} fileLoading={fileLoading} setFile={setFile} />
    </InputWrapper>
  );
}
