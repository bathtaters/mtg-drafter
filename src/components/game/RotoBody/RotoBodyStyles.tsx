import type { ReactNode } from "react";
import type { BasicPlayer, CardOptions, GameCardFull } from "types/game";
import { TabLabels } from "types/game";
import Card from "../Card/Card";
import EyeIcon from "components/svgs/EyeIcon";
import BotIcon from "components/svgs/BotIcon";
import AutoIcon from "components/svgs/AutoIcon";
import { BOT } from "assets/constants";

// -- SEAT MARKERS -- \

/** Bots get the bot icon, players on autopick the autopick icon (else nothing) */
export const seatMode = (seat?: Pick<BasicPlayer, "autopick" | "sessionId">) =>
  seat?.sessionId === BOT ? "bot" : seat?.autopick ? "autopick" : undefined;

export const SeatModeIcon = ({
  seat,
  className = "h-3",
}: {
  seat?: Pick<BasicPlayer, "autopick" | "sessionId">;
  className?: string;
}) => {
  const mode = seatMode(seat);
  if (!mode) return null;
  const Icon = mode === "bot" ? BotIcon : AutoIcon;
  return (
    <span title={mode === "bot" ? "Bot" : "Autopick"} className="inline-flex shrink-0">
      <Icon
        className={`${className} w-auto ${mode === "bot" ? "fill-current stroke-current" : "stroke-current fill-none"}`}
      />
    </span>
  );
};

// -- STATUS STRIP -- \\

export const TurnStripStyle = ({
  title,
  detail,
  className = "",
}: {
  title: ReactNode;
  detail?: ReactNode;
  className?: string;
}) => (
  <div
    className={`w-full max-w-6xl m-auto mb-6 px-4 py-3 rounded-lg shadow-xs shadow-black text-left bg-base-300 text-base-content ${className}`}
  >
    <div className="font-serif text-xl md:text-2xl">{title}</div>
    {detail && <div className="text-sm opacity-80">{detail}</div>}
  </div>
);


// -- CARD PREVIEWS -- \\

/** A pool card at full size, for previews */
export const PreviewCard = ({
  card,
  cardOptions,
}: {
  card: GameCardFull;
  cardOptions: CardOptions;
}) => (
  <Card
    // (A fresh card per card shown: its face state belongs to the card)
    key={card.id}
    card={card.card}
    isFoil={card.foil}
    showImage={cardOptions.showArt}
    className="w-card h-card text-card"
    container={TabLabels.pack}
  />
);

/** A card preview pinned to the bottom-left corner of the screen */
export const FloatingPreview = ({
  card,
  cardOptions,
  className = "",
}: {
  card?: GameCardFull;
  cardOptions: CardOptions;
  className?: string;
}) =>
  card && (
    <div className={`fixed bottom-4 left-4 z-40 pointer-events-none ${className}`}>
      <PreviewCard card={card} cardOptions={cardOptions} />
    </div>
  );

/** Shows the card where there's no preview panel: hover to peek, click to keep it up */
export const PreviewButton = ({
  active,
  className = "",
  onClick,
  onHover,
}: {
  active: boolean;
  className?: string;
  /** (Given the button, to place a preview beside it) */
  onClick: (button: HTMLElement) => void;
  onHover: (isHovered: boolean, button: HTMLElement) => void;
}) => (
  <button
    type="button"
    title="Preview card"
    aria-label="Preview card"
    aria-pressed={active}
    data-preview-button
    onClick={(ev) => onClick(ev.currentTarget)}
    onMouseEnter={(ev) => onHover(true, ev.currentTarget)}
    onMouseLeave={(ev) => onHover(false, ev.currentTarget)}
    className={`btn btn-ghost btn-xs join-item px-1 sm:px-2 text-inherit hover:text-primary hover:bg-transparent hover:border-transparent hover:shadow-none ${active ? "btn-active" : ""} ${className}`}
  >
    <EyeIcon open={true} className="w-4 h-4 fill-current" />
  </button>
);
