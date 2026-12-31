import type { ReactNode } from "react";
import type { CardOptions, GameCardFull, PickInfo } from "types/game";
import type { QueueSlot } from "types/roto";
import { useEffect } from "react";
import {
  CardContainerWrapper,
  CardCounter,
  ContainerLabelStyle,
} from "../../CardContainer/CardContainerStyles";
import CardLine from "../CardLine";
import { EmptyStyle } from "components/base/styles/AppStyles";
import {
  QueueButton,
  QueueRowStyle,
  RowButton,
  RowButtons,
} from "./QueueStyles";
import { FloatingPreview, PreviewButton } from "../RotoBodyStyles";
import QueueIcon from "components/svgs/QueueIcon";
import {
  cleanQueue,
  moveInSlot,
  moveSlot,
  removeFromSlot,
} from "./queue.utils";
import { slotCards } from "../../shared/roto.utils";
import { usePreviewLatch } from "../dismiss.hook";
import { ExportIcon } from "components/svgs/MenuIcons";

type Props = {
  slots: QueueSlot[];
  cards: Map<string, GameCardFull>;
  /** Who took each taken card, and at which pick */
  pickInfo: PickInfo;
  /** The entry picked in the queue (the next "Backup for" goes to it) */
  selectedSlot: number;
  onSelectSlot: (slotIdx: number) => void;
  isTaken: (cardId: string) => boolean;
  canPickFromQueue: boolean;
  onChange: (slots: QueueSlot[]) => void;
  onPickFromQueue: () => void;
  /** Show a card in the pool's preview panel while it's hovered (undefined to stop) */
  onPeek: (cardId?: string) => void;
  cardOptions: CardOptions;
  /** Classes for the preview buttons and their preview (hide them where the
   *  pool's preview panel is on screen) */
  previewClass?: string;
  /** Close button action */
  onClose?: () => void;
  /** Opens the import/export modal */
  onOpenText?: () => void;
  /** Autopick switch & card preview */
  autopick?: ReactNode;
};

export default function QueuePanel({
  slots,
  cards,
  pickInfo,
  selectedSlot,
  onSelectSlot,
  isTaken,
  canPickFromQueue,
  onChange,
  onPickFromQueue,
  onPeek,
  cardOptions,
  previewClass = "",
  onClose,
  onOpenText,
  autopick,
}: Props) {
  const cleaned = cleanQueue(slots, isTaken);

  // Preview buttons: hovering one shows its card, clicking keeps it up
  const peek = usePreviewLatch<{ id: string }>();
  const shownId = peek.shown?.id;
  const shownCard =
    shownId && slots.some((slot) => slotCards(slot).includes(shownId))
      ? cards.get(shownId)
      : undefined;
  // Rows that change or go away under the mouse don't report it leaving
  useEffect(() => () => onPeek(undefined), [slots, onPeek]);

  return (
    <CardContainerWrapper
      isPrimary
      title={
        <>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <ContainerLabelStyle>
              <QueueIcon className="h-5 md:h-7 fill-primary-content stroke-primary mr-1 md:mr-2" />
              Queue
              <CardCounter text={`${slots.length}`} />
            </ContainerLabelStyle>
            {onClose && (
              <button
                type="button"
                aria-label="Close queue"
                className="btn btn-ghost btn-sm btn-circle xl:hidden"
                onClick={onClose}
              >
                ✕
              </button>
            )}
            <div className="w-full flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <QueueButton
                  filled
                  label="Pick next in queue"
                  disabled={!canPickFromQueue}
                  onClick={onPickFromQueue}
                />
                {onOpenText && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline btn-secondary"
                    title="Import / Export"
                    aria-label="Import / Export"
                    onClick={onOpenText}
                  >
                    <ExportIcon className="w-4" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <QueueButton
                  label="Clear taken"
                  disabled={cleaned === slots}
                  onClick={() => onChange(cleaned)}
                />
                <QueueButton
                  label="Clear all"
                  disabled={!slots.length}
                  onClick={() => onChange([])}
                />
                {autopick}
              </div>
            </div>
          </div>
        </>
      }
    >
      {!slots.length ? (
        <EmptyStyle>Your queue is empty.</EmptyStyle>
      ) : (
        <ol
          className="flex flex-col gap-1.5 mt-4 text-left"
          onMouseLeave={() => onPeek(undefined)}
        >
          {slots.map((slot, slotIdx) => (
            <li
              key={`${slotIdx}-${slot.card}`}
              role="button"
              tabIndex={0}
              aria-pressed={selectedSlot === slotIdx}
              onClick={() => onSelectSlot(slotIdx)}
              onKeyDown={(ev) => {
                if (ev.target !== ev.currentTarget) return; // (Row buttons)
                if (ev.key !== "Enter" && ev.key !== " ") return;
                ev.preventDefault();
                onSelectSlot(slotIdx);
              }}
              className={`rounded-lg bg-base-300/60 px-2 py-1 flex flex-col gap-0.5 cursor-pointer ${
                selectedSlot === slotIdx ? "ring-2 ring-primary" : ""
              }`}
            >
              {slotCards(slot).map((cardId, cardIdx) => {
                const card = cards.get(cardId);
                const taken = isTaken(cardId);
                const isBackup = cardIdx > 0;
                const last = cardIdx === slot.backups.length;
                const what = isBackup ? "backup" : "pick";
                const moveBy = (delta: number) =>
                  onChange(
                    isBackup
                      ? moveInSlot(slots, slotIdx, cardIdx, delta)
                      : moveSlot(slots, slotIdx, delta),
                  );

                return (
                  <QueueRowStyle
                    key={`${cardIdx}-${cardId}`}
                    isBackup={isBackup}
                    isTaken={taken}
                    // (A tap isn't a hover: it would leave the card stuck in the preview)
                    onPointerEnter={(ev) =>
                      ev.pointerType === "mouse" && onPeek(cardId)
                    }
                  >
                    <span className="w-6 text-right opacity-60 shrink-0">
                      {isBackup ? "↳" : slotIdx + 1}
                    </span>
                    <CardLine
                      compact
                      card={card?.card}
                      taken={taken}
                      takenBy={pickInfo[cardId]}
                    />
                    <RowButtons>
                      <PreviewButton
                        active={peek.isLatched(cardId)}
                        className={previewClass}
                        onClick={() => peek.toggle({ id: cardId })}
                        onHover={(isHovered) =>
                          peek.hover(isHovered ? { id: cardId } : undefined)
                        }
                      />
                      <RowButton
                        label="↑"
                        title={`Move ${what} up`}
                        disabled={isBackup ? false : slotIdx === 0}
                        onClick={() => moveBy(-1)}
                      />
                      <RowButton
                        label="↓"
                        title={`Move ${what} down`}
                        disabled={
                          isBackup ? last : slotIdx === slots.length - 1
                        }
                        onClick={() => moveBy(1)}
                      />
                      <RowButton
                        label="✕"
                        title={`Remove ${what}`}
                        onClick={() =>
                          onChange(removeFromSlot(slots, slotIdx, cardIdx))
                        }
                      />
                    </RowButtons>
                  </QueueRowStyle>
                );
              })}
            </li>
          ))}
        </ol>
      )}

      <FloatingPreview
        card={shownCard}
        cardOptions={cardOptions}
        className={previewClass}
      />
    </CardContainerWrapper>
  );
}
