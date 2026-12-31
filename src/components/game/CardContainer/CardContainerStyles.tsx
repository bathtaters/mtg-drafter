import type { MouseEventHandler, ReactNode } from "react";
import { EmptyStyle } from "components/base/styles/AppStyles";
import RadialProgress from "components/base/common/RadialProgress";
import { ExportIcon } from "components/svgs/MenuIcons";

export const NoCards = () => <EmptyStyle>No cards.</EmptyStyle>;
export const NoPack = () => <EmptyStyle>Awaiting next pack.</EmptyStyle>;
export const RoundOver = () => <EmptyStyle>Awaiting next round.</EmptyStyle>;
export const PausedGame = () => <EmptyStyle>The game is paused.</EmptyStyle>;
export const NotLive = () => (
  <div className="text-sm font-extralight italic text-base-content opacity-60 mt-8">
    Cards are not updated in real time. Click reload button to update.
  </div>
);

// loading -1 = loading pack; loading > 0 = loading images
export const LoadingPack = ({
  loading,
  count = 0,
}: {
  loading: number;
  count?: number;
}) =>
  loading == null ? (
    loading
  ) : (
    <EmptyStyle>
      <RadialProgress value={count - loading} maxValue={count} />
      <div className="mt-8">
        {loading < 1 ? "Looking for pack" : "Loading cards"}.
      </div>
    </EmptyStyle>
  );

export const CardContainerWrapper = ({
  title,
  isPrimary,
  children,
  onClick,
}: {
  title: ReactNode;
  isPrimary: boolean;
  children: ReactNode;
  onClick?: MouseEventHandler;
}) => (
  <div
    onClick={onClick}
    className={`relative rounded-lg shadow-md shadow-black mb-8 grow ${
      isPrimary
        ? "text-primary bg-primary-content/40"
        : "text-secondary bg-secondary-content/40"
    }`}
  >
    <div className="min-h-16 p-4 text-left text-xl font-medium">{title}</div>
    <div className="px-4 pb-8">{children}</div>
  </div>
);

export const ContainerHeaderStyle = ({ children }: { children: ReactNode }) => (
  <span className="grid grid-cols-3 items-start">{children}</span>
);

export const ContainerLabelStyle = ({ children }: { children: ReactNode }) => (
  <span className="flex items-center">{children}</span>
);

export type ContainerButton = {
  title: string;
  onClick?: MouseEventHandler;
  icon: ReactNode;
};

export const LandContainerStyle = ({
  buttons = [],
}: {
  buttons: Partial<ContainerButton>[];
}) => (
  <div className="ml-auto col-span-2 flex items-center justify-end gap-2">
    {buttons.map(({ title, onClick, icon }) =>
      !title ? null : (
        <button
          key={title}
          type="button"
          title={title}
          aria-label={title}
          onClick={onClick}
          className="relative z-20 flex justify-end gap-0 md:gap-2"
        >
          {icon}
        </button>
      ),
    )}
  </div>
);

export const CardCounter = ({ text = "–" }: { text?: string }) => (
  <span className="badge badge-outline md:badge-lg align-top ml-2 whitespace-nowrap text-sm">
    {text}
  </span>
);

export const LandCounterStyle = ({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) => (
  <span className={`badge badge-sm py-2 md:badge-lg ${className} flex gap-1`}>
    {children}
  </span>
);

export const ExportButton = () => (
  <span className="btn btn-circle btn-sm btn-outline hover:bg-base-content hover:text-base-100 hover:border-base-content">
    <ExportIcon className="w-4" />
  </span>
);

export const LandButton = () => (
  <span className="btn btn-circle btn-sm btn-outline hover:bg-base-content hover:text-base-100 hover:border-base-content">
    <i className="ms ms-land text-base" />
  </span>
);

export const CardsWrapper = ({
  hideCards,
  children,
}: {
  hideCards: boolean;
  children: ReactNode;
}) => (
  <div
    className={`${hideCards ? "hidden" : "flex"} gap-4 flex-wrap justify-center`}
  >
    {children}
  </div>
);
