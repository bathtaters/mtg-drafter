import type { ReactNode } from "react";
import {
  SidebarButton,
  SidebarContainer,
  SidebarDrawerStyle,
} from "../../PlayerSidebar/PlayerSidebarStyles";
import QueueIcon from "components/svgs/QueueIcon";

type Props = {
  isOpen: boolean;
  setOpen: (open: boolean) => void;
  /** Cards in the queue, shown on the tab */
  count: number;
  /** The queue itself */
  panel: ReactNode;
  /** No queue to show (the draft is over): same page, no drawer */
  disabled?: boolean;
  children?: ReactNode;
};

/** The queue slides in from the left (like the players on the right): wide
 *  screens make room for it, narrow ones show it over the page. */
export default function QueueDrawer({
  isOpen,
  setOpen,
  count,
  panel,
  disabled,
  children,
}: Props) {
  return (
    <SidebarDrawerStyle
      side="start"
      isOpen={isOpen && !disabled}
      overlayClick={() => setOpen(false)}
      sidebarContent={
        !disabled && (
        <SidebarContainer
          side="start"
          isOpen={isOpen}
          button={
            <SidebarButton
              side="start"
              active={isOpen}
              onClick={() => setOpen(!isOpen)}
              icon={
                <QueueIcon className="w-full p-2 md:p-3 fill-none stroke-current" />
              }
              badge={count ? String(count) : undefined}
            />
          }
        >
          <div className="flex-grow min-w-0 p-4 overflow-y-auto scrollbar-primary">
            {panel}
          </div>
        </SidebarContainer>
        )
      }
    >
      {children}
    </SidebarDrawerStyle>
  );
}
