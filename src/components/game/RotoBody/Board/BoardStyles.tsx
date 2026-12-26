import type { HTMLAttributes, MouseEventHandler, ReactNode } from "react";
import { CardsWrapper } from "../../CardContainer/CardContainerStyles";
import { bgdClass as colorBgd } from "components/base/styles/manaIcons";

/** Text colour that reads on a card colour background (light on black) */
export const textOnBgd = (bgdClass: string) =>
  bgdClass === colorBgd.b ? "text-gray-200" : "text-ms";

export const BoardScroller = ({ children }: { children: ReactNode }) => (
  <div className="w-full flex-grow overflow-x-auto pb-2">
    <table className="table table-xs md:table-sm min-w-max w-full text-left">
      {children}
    </table>
  </div>
);

export const SeatHeader = ({
  name,
  icon,
  isMine,
  isCurrent,
  isSelected,
  isEmpty,
  onClick,
}: {
  name: ReactNode;
  /** Shown after the name (e.g. bot / autopick) */
  icon?: ReactNode;
  isMine?: boolean;
  isCurrent?: boolean;
  isSelected?: boolean;
  /** Nobody is in the seat (crossed out, like in the pick stream) */
  isEmpty?: boolean;
  onClick?: MouseEventHandler;
}) => (
  <th
    onClick={onClick}
    className={`min-w-28 max-w-40 truncate cursor-pointer select-none ${
      isCurrent ? "text-secondary" : ""
    }`}
    title={
      [isCurrent && "On the clock", isEmpty && "Disconnected"]
        .filter(Boolean)
        .join(", ") || undefined
    }
  >
    <span className="inline-flex items-center gap-1 max-w-full">
      {/* (The underline goes on the name: it doesn't reach inside inline-flex) */}
      <span
        className={`truncate ${
          // (Both are one CSS property, so a selected empty seat needs both at once)
          isSelected && isEmpty
            ? "[text-decoration-line:underline_line-through]"
            : isSelected
              ? "underline"
              : isEmpty
                ? "line-through"
                : ""
        } ${isEmpty ? "opacity-50" : ""}`}
      >
        {name}
        {isMine && " (you)"}
      </span>
      {icon}
    </span>
  </th>
);

/** A pick's box: its card's colour once made, dashed until then */
export const PickCellStyle = ({
  bgdClass,
  isCurrent,
  isMine,
  className = "",
  children,
  ...props
}: {
  bgdClass?: string;
  isCurrent?: boolean;
  isMine?: boolean;
  className?: string;
  children: ReactNode;
} & Omit<HTMLAttributes<HTMLDivElement>, "className">) => (
  <div
    {...props}
    className={`rounded px-1.5 py-1 min-h-10 text-xs md:text-sm leading-tight ${
      bgdClass
        ? `${bgdClass} ${textOnBgd(bgdClass)}`
        : "border border-dashed border-base-content/20"
    } ${isCurrent ? "ring-2 ring-secondary animate-pulse" : ""} ${
      isMine && !bgdClass ? "bg-primary/10" : ""
    } ${className}`}
  >
    {children}
  </div>
);

export const BoardCellStyle = ({
  title,
  ...props
}: {
  bgdClass?: string;
  isCurrent?: boolean;
  isMine?: boolean;
  title?: string;
  children: ReactNode;
}) => (
  <td title={title} className="align-top p-1">
    <PickCellStyle {...props} />
  </td>
);

export const BoardSection = ({
  title,
  children,
}: {
  title: ReactNode;
  children: ReactNode;
}) => (
  <section className="mt-6">
    <h3 className="font-serif text-xl mb-3 text-secondary">{title}</h3>
    <CardsWrapper hideCards={false}>{children}</CardsWrapper>
  </section>
);
