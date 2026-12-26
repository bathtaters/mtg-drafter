import type { ReactNode } from "react";
import type { CardOptions, GameCardFull } from "types/game";
import { TabLabels } from "types/game";
import Card from "../Card/Card";
import EyeIcon from "components/svgs/EyeIcon";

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
    className={`w-full max-w-6xl m-auto mb-6 px-4 py-3 rounded-lg shadow-sm shadow-black text-left bg-base-300 text-base-content ${className}`}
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
    className={`btn btn-ghost btn-xs join-item px-2 ${active ? "btn-active" : ""} ${className}`}
  >
    <EyeIcon open={true} className="w-4 h-4 fill-current" />
  </button>
);
