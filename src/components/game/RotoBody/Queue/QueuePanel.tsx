import type { GameCardFull, PickInfo } from "types/game";
import type { QueueSlot } from "types/roto";
import { CardCounter } from "../../CardContainer/CardContainerStyles";
import { CardContainerWrapper } from "../../CardContainer/CardContainerStyles";
import CardLine from "../CardLine";
import {
  QueueButton,
  QueueHelp,
  QueueRowStyle,
  RowButton,
  RowButtons,
} from "./QueueStyles";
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
  /** The card that would be picked from the queue right now (if any) */
  nextCardId?: string;
  canPickFromQueue: boolean;
  onChange: (slots: QueueSlot[]) => void;
  onPickFromQueue: () => void;
};

export default function QueuePanel({
  slots,
  cards,
  pickInfo,
  selectedSlot,
  onSelectSlot,
  className,
  isTaken,
  nextCardId,
  canPickFromQueue,
  onChange,
  onPickFromQueue,
}: Props) {
  const hasTaken = cleanQueue(slots, isTaken) !== slots;

  return (
    <CardContainerWrapper
      isPrimary
      className={className}
      title={
        <>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="flex items-center">
              Queue
              <CardCounter text={`${slots.length}`} />
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <QueueButton
                primary
                label={
                  nextCardId
                    ? `Pick ${cards.get(nextCardId)?.card.name ?? "from queue"}`
                    : "Pick from queue"
                }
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
          <QueueHelp>
            Picked for you, top to bottom, when your timer runs out. A taken
            card falls back to its backups in order; once a pick is made the
            whole entry goes. Select an entry to add backups to it.
          </QueueHelp>
        </>
      }
    >
      {!slots.length ? (
        <div className="italic opacity-60 my-10 px-4">
          Your queue is empty. Select a card in the Pool tab, then use “Add to
          queue” — or “Backup for…” to attach it to a pick you already queued.
        </div>
      ) : (
        <ol className="flex flex-col gap-2 mt-4 text-left">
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
                  >
                    <span className="w-6 text-right opacity-60 shrink-0">
                      {isBackup ? "↳" : slotIdx + 1}
                    </span>
                    <CardLine
                      card={card?.card}
                      taken={taken}
                      takenBy={`${pickInfo[cardId]?.name ?? "Taken"}${
                        pickInfo[cardId]?.pick ? ` #${pickInfo[cardId]?.pick}` : ""
                      }`}
                    />
                    <RowButtons>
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
    </CardContainerWrapper>
  );
}
