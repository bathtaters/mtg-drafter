import { MouseEventHandler, ReactNode } from "react";
import Selector from "components/base/common/FormElements/Selector";
import UserIcon from "components/svgs/UserIcon";
import TimerIcon from "components/svgs/TimerIcon";
import PackIcon from "components/svgs/PackIcon";
import DeckIcon from "components/svgs/DeckIcon";
import CardIcon from "components/svgs/CardIcon";

// SHARED

export const InputWrapper = ({ children }: { children: ReactNode }) => (
  <div className="grid grid-cols-1 p-4 pt-0 gap-8 sm:grid-cols-2">
    {children}
  </div>
);

export const FieldWrapper = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => (
  <fieldset className="flex flex-col w-full border border-secondary rounded-lg relative pb-4">
    <legend className="px-2">
      <h3>{label}</h3>
    </legend>
    {children}
  </fieldset>
);

export const PlayersLabel = () => (
  <span className="flex items-center gap-2">
    <UserIcon className="fill-current stroke-base-300 inline-block h-5 w-6" />
    Players
  </span>
);
export const TimerLabel = () => (
  <span className="flex items-center gap-2">
    <TimerIcon className="fill-current stroke-base-300 inline-block h-5 w-6" />
    Timer
  </span>
);

// CUBE FORM

export const PacksLabel = () => (
  <span className="flex items-center gap-2">
    <PackIcon className="fill-current stroke-base-300 inline-block h-7 w-6" />
    Packs
  </span>
);
export const PackSizeLabel = () => (
  <span className="flex items-center gap-2">
    <DeckIcon className="fill-current stroke-base-300 inline-block h-6 w-6" />
    Pack Size
  </span>
);

// ROTISSERIE FORM

export const PicksLabel = () => (
  <span className="flex items-center gap-2">
    <CardIcon className="stroke-current fill-none inline-block h-5 w-6" />
    Picks Each
  </span>
);

export const PoolStatus = ({
  size,
  needed,
  isShort,
}: {
  size: number;
  needed: number;
  isShort?: boolean;
}) => (
  <p
    className={`px-4 pt-2 text-sm text-center ${isShort ? "text-error" : "opacity-70"}`}
  >
    {`Pool: ${size} cards · Needs ${needed}`}
    {isShort && " — add cards or reduce picks/players"}
  </p>
);

export const HelpButton = ({ tip }: { tip: string }) => (
  <div
    data-tip={tip}
    className="absolute bottom-2 right-2 
    btn btn-circle btn-sm btn-secondary p-0 text-lg
    border-none bg-secondary/60 hover:bg-secondary/60
    tooltip tooltip-left flex whitespace-pre-line"
  >
    ?
  </div>
);

// BOOSTER FORM

export const BasicsLabel = () => (
  <span className="flex items-center gap-2">
    <CardIcon className="stroke-current fill-none inline-block h-5 w-6" />
    Include Basic Lands
  </span>
);

export const PacksWrapper = ({ children }: { children: ReactNode }) => (
  <div className="min-h-72 flex flex-col gap-2 items-center px-4 py-2">
    {children}
  </div>
);

export const PackSelector = <ID extends string | number>(
  props: Parameters<typeof Selector<ID>>["0"],
) => (
  <Selector
    {...props}
    wrapperClass="w-full max-w-76"
    className="select-secondary w-full"
  />
);

export const PackButtonWrapper = ({ children }: { children: ReactNode }) => (
  <div className="join place-self-stretch">{children}</div>
);

export const PackButton = ({
  onClick,
  children,
}: {
  onClick?: MouseEventHandler;
  children: ReactNode;
}) => (
  <button
    type="button"
    onClick={onClick}
    className="btn btn-secondary btn-outline join-item text-lg grow"
  >
    {children}
  </button>
);
