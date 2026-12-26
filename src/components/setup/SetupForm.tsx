import type { SetupProps } from "types/setup";
import Spinner from "components/base/common/Spinner";
import Overlay from "components/base/common/Overlay";
import CubeForm from "./subcomponents/CubeForm";
import BoosterForm from "./subcomponents/BoosterForm";
import RotoForm from "./subcomponents/RotoForm";
import {
  FormWrapper,
  FormTitle,
  TypeTabs,
  SubmitButton,
  ErrorText,
} from "./styles/SetupStyles";
import useSetupController from "./services/setup.controller";
import { setupLimits } from "assets/constants";

type Props = SetupProps;

export default function SetupForm({ setList }: Props) {
  const setup = useSetupController();
  const { options, submitForm, gameLoading, error, setOption } = setup;

  return (
    <FormWrapper onSubmit={submitForm}>
      <FormTitle
        placeholder="Enter Title"
        value={options.name}
        setValue={setOption.name}
        {...setupLimits.name}
      />

      <TypeTabs selected={options.type} setSelected={setOption.type} />
      {options.type === "Cube" ? (
        <CubeForm {...setup} />
      ) : options.type === "Rotisserie" ? (
        <RotoForm {...setup} />
      ) : (
        <BoosterForm {...setup} setList={setList} />
      )}

      <ErrorText>{error}</ErrorText>
      <SubmitButton disabled={!submitForm}>Start Draft ▶</SubmitButton>

      <Overlay hide={!gameLoading}>
        <Spinner />
      </Overlay>
    </FormWrapper>
  );
}
