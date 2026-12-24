import type { CardOptions, GameCardFull, PickInfo } from "types/game";
import type { QueueSlot } from "types/roto";
import { useEffect, useState } from "react";
import { CardCounter } from "../../CardContainer/CardContainerStyles";
import { CardContainerWrapper } from "../../CardContainer/CardContainerStyles";
import CardLine from "../CardLine";
import {
  PreviewButton,
  QueueButton,
  QueueRowStyle,
  RowButton,
  RowButtons,
} from "./QueueStyles";
import { FloatingPreview } from "../RotoBodyStyles";
import { containerIcon } from "../../GameBody/GameBodyStyles";
import { RotoTabs } from "types/roto";
import {
  cleanQueue,
  moveInSlot,
  moveSlot,
  removeFromSlot,
} from "./queue.utils";
import { slotCards } from "../../shared/roto.utils";

type Props = {
  slots: QueueSlot[];
  cards: Map<string, GameCardFull>;
  /** Who took each taken card, and at which pick */
  pickInfo: PickInfo;
  /** The entry picked in the queue (the next "Backup for" goes to it) */
  selectedSlot: number;
  onSelectSlot: (slotIdx: number) => void;
  className?: string;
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
};

export default function QueuePanel({
  slots,
  cards,
  pickInfo,
  selectedSlot,
  onSelectSlot,
  className,
  isTaken,
  canPickFromQueue,
  onChange,
  onPickFromQueue,
  onPeek,
  cardOptions,
  previewClass = "",
}: Props) {
  const hasTaken = cleanQueue(slots, isTaken) !== slots;

  // Preview buttons: hovering one shows its card, clicking keeps it up
  const [latchedId, setLatchedId] = useState<string>();
  const [eyeHoverId, setEyeHoverId] = useState<string>();
  const shownId = eyeHoverId ?? latchedId;
  const shownCard =
    shownId && slots.some((slot) => slotCards(slot).includes(shownId))
      ? cards.get(shownId)
      : undefined;
  // Esc or a click anywhere else puts the kept card away
  useEffect(() => {
    if (!latchedId) return;
    const onKey = (ev: KeyboardEvent) =>
      ev.key === "Escape" && setLatchedId(undefined);
    const onClick = (ev: MouseEvent) =>
      !(
        ev.target instanceof Element &&
        ev.target.closest("[data-preview-button]")
      ) && setLatchedId(undefined);
    window.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, [latchedId]);
  // Rows that change or go away under the mouse don't report it leaving
  useEffect(() => () => onPeek(undefined), [slots, onPeek]);

  return (
    <CardContainerWrapper
      isPrimary
      className={className}
      title={
        <>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="flex items-center">
              {containerIcon[RotoTabs.queue]}
              Queue
              <CardCounter text={`${slots.length}`} />
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <QueueButton
                primary
                label="Pick next in queue"
                disabled={!canPickFromQueue}
                onClick={onPickFromQueue}
              />
              <QueueButton
                label="Clear taken"
                disabled={!hasTaken}
                onClick={() => onChange(cleanQueue(slots, isTaken))}
              />
              <QueueButton
                label="Clear all"
                disabled={!slots.length}
                onClick={() => onChange([])}
              />
            </div>
          </div>
        </>
      }
    >
      {!slots.length ? (
        <div className="italic opacity-60 my-10 px-4">Your queue is empty.</div>
      ) : (
        <ol
          className="flex flex-col gap-2 mt-4 text-left"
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
              className={`rounded-lg bg-base-300/60 p-2 flex flex-col gap-1 cursor-pointer ${
                selectedSlot === slotIdx ? "ring-2 ring-primary" : ""
              }`}
            >
              {slotCards(slot).map((cardId, cardIdx) => {
                const card = cards.get(cardId);
                const taken = isTaken(cardId);
                const isBackup = cardIdx > 0;
                const last = cardIdx === slot.backups.length;
                const what = isBackup ? "backup" : "pick";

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
                      card={card?.card}
                      taken={taken}
                      takenBy={`${pickInfo[cardId]?.name ?? "Taken"}${
                        pickInfo[cardId]?.pick
                          ? ` #${pickInfo[cardId]?.pick}`
                          : ""
                      }`}
                    />
                    <RowButtons>
                      <PreviewButton
                        active={latchedId === cardId}
                        className={previewClass}
                        onClick={() => {
                          setEyeHoverId(undefined);
                          setLatchedId((id) =>
                            id === cardId ? undefined : cardId,
                          );
                        }}
                        onHover={(isHovered) =>
                          setEyeHoverId(isHovered ? cardId : undefined)
                        }
                      />
                      <RowButton
                        label="↑"
                        title={`Move ${what} up`}
                        disabled={isBackup ? false : slotIdx === 0}
                        onClick={() =>
                          onChange(
                            isBackup
                              ? moveInSlot(slots, slotIdx, cardIdx, -1)
                              : moveSlot(slots, slotIdx, -1),
                          )
                        }
                      />
                      <RowButton
                        label="↓"
                        title={`Move ${what} down`}
                        disabled={
                          isBackup ? last : slotIdx === slots.length - 1
                        }
                        onClick={() =>
                          onChange(
                            isBackup
                              ? moveInSlot(slots, slotIdx, cardIdx, 1)
                              : moveSlot(slots, slotIdx, 1),
                          )
                        }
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
