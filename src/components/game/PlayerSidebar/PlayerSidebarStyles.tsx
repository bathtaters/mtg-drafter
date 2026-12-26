import type { MouseEventHandler, ReactNode } from "react";
import SidebarDrawer, {
  type Props as SidebarProps,
} from "components/base/common/SidebarDrawer";
import UserIcon from "components/svgs/UserIcon";

/** Which edge of the screen a drawer comes from */
type Side = "start" | "end";

export const SidebarDrawerStyle = ({
  children,
  side = "end",
  ...props
}: Pick<
  SidebarProps,
  "isOpen" | "overlayClick" | "sidebarContent" | "children"
> & { side?: Side }) => (
  <SidebarDrawer
    {...props}
    className={`${side === "end" ? "drawer-end " : ""}w-full h-full`}
    sidebarClass="!relative z-40"
  >
    <div className="w-full h-full flex flex-col">{children}</div>
  </SidebarDrawer>
);

export const SidebarContainer = ({
  isOpen,
  button = <ButtonSpacer />,
  side = "end",
  children,
}: {
  isOpen: boolean;
  button?: ReactNode;
  side?: Side;
  children?: ReactNode;
}) => (
  <>
    <div className={`relative h-full ${isOpen ? "xl:w-[21rem]" : ""}`} />
    <div
      className={`fixed top-0 ${side === "end" ? "right-0" : "left-0 flex-row-reverse"} flex xl:w-96 h-full pointer-events-none player-drawer-offset`}
    >
      {button}
      <div
        className={`flex justify-start gap-1 min-w-60 md:min-w-72 bg-base-200 ${side === "end" ? "border-l-2 border-secondary" : "border-r-2 border-primary"} w-full min-h-full pointer-events-auto`}
      >
        {children}
      </div>
    </div>
  </>
);

export const PlayerListWrapper = ({
  title = "Draft Order",
  children,
}: {
  title?: string;
  children?: ReactNode;
}) => (
  <div className="flex-grow flex flex-col gap-2 py-4 pr-4 overflow-y-auto scrollbar-secondary">
    <h2 className="text-center font-serif mb-4 font-normal opacity-80">
      {title}
    </h2>
    {children}
  </div>
);

export const ButtonSpacer = () => (
  <div className="invisible btn-sm md:btn-md btn-square ml-2" />
);

export const SidebarButton = ({
  hide,
  active,
  onClick,
  side = "end",
  icon = <UserIcon className="w-full p-2 md:p-3 fill-current" />,
  badge,
}: {
  hide?: boolean;
  active?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  side?: Side;
  icon?: ReactNode;
  /** A small count in the corner */
  badge?: string;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`btn ${side === "end" ? "btn-secondary" : "btn-primary"} btn-outline btn-square btn-sm md:btn-md bg-base-200/80${
      active ? " swap-active" : ""
    }${
      hide ? " sm:invisible inline-grid" : ""
    } z-40 ${side === "end" ? "rounded-e-none border-r-0" : "rounded-s-none border-l-0"} mt-[4.5rem] md:mt-20 pointer-events-auto swap swap-rotate`}
  >
    <div className="swap-off">{icon}</div>
    <div className="swap-on text-2xl md:text-4xl">✕</div>
    {badge && !active && (
      <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap badge badge-neutral badge-sm shadow shadow-black">
        {badge}
      </span>
    )}
  </button>
);

export const Arrow = ({ isDown }: { isDown?: boolean }) => (
  <div className="w-8 px-1 overflow-hidden">
    <div
      className={`relative h-full ${isDown ? "-mt-16 " : "mt-16 "}transition-all duration-500`}
    >
      <svg
        viewBox="0 0 30 10000"
        className={`absolute w-full ${isDown ? "bottom-0" : "top-0"} fill-base-content/50`}
      >
        {typeof isDown === "boolean" && (
          <path
            d={
              isDown
                ? "M 30 0 L 30 10000 L 0 9960 L 15 9960 L 15 0 L 30 0 Z"
                : "M 30 0 L 30 10000 L 15 10000 L 15 40 L 0 40 L 30 0 Z"
            }
          />
        )}
      </svg>
    </div>
  </div>
);
