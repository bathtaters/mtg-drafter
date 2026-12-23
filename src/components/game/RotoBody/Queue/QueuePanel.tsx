import type { GameCardFull } from "types/game";
import type { QueueSlot } from "types/roto";
import { CardCounter } from "../../CardContainer/CardContainerStyles";
import { CardContainerWrapper } from "../../CardContainer/CardContainerStyles";
import { symbolFix } from "../../Card/RenderedCard/card.services";
import {
  EmptyQueue,
  ManaCost,
  QueueButton,
  QueueCardName,
  QueueHelp,
  QueueIndex,
  QueueList,
  QueueRowStyle,
  QueueSlotStyle,
  QueueToolbar,
  RowButton,
  RowButtons,
  TakenBadge,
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
  owners: Map<string, string | null>;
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
  owners,
  isTaken,
  nextCardId,
  canPickFromQueue,
  onChange,
  onPickFromQueue,
}: Props) {
  const hasTaken = cleanQueue(slots, isTaken) !== slots;

  return (
    <CardContainerWrapper
      isPrimary={false}
      title={
        <>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="flex items-center">
              Queue
              <CardCounter text={`${slots.length}`} />
            </span>
            <QueueToolbar>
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
            </QueueToolbar>
          </div>
          <QueueHelp>
            Cards here are picked for you, top to bottom, when your timer runs
            out. If a card is taken, its backups are tried in order. Once a pick
            is made the whole entry — backups included — is removed.
          </QueueHelp>
        </>
      }
    >
      {!slots.length ? (
        <EmptyQueue>
          Your queue is empty. Select a card in the Pool tab, then use “Add to
          queue” — or “Backup for…” to attach it to a pick you already queued.
        </EmptyQueue>
      ) : (
        <QueueList>
          {slots.map((slot, slotIdx) => (
            <QueueSlotStyle key={`${slotIdx}-${slot.card}`}>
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
                    <QueueIndex>{isBackup ? "↳" : slotIdx + 1}</QueueIndex>
                    <ManaCost
                      html={symbolFix(card?.card.manaCost ?? null, false)}
                    />
                    <QueueCardName
                      name={card?.card.name ?? "Loading…"}
                      type={card?.card.type}
                      isTaken={taken}
                    />
                    {taken && (
                      <TakenBadge
                        by={owners.get(card?.playerId ?? "") ?? undefined}
                      />
                    )}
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
            </QueueSlotStyle>
          ))}
        </QueueList>
      )}
    </CardContainerWrapper>
  );
}
