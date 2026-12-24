import type { QueueSlot } from "types/roto";
import { slotCards } from "../../shared/roto.utils";
import { rotoLimits } from "assets/constants";

// Pure queue editing. A slot is an ordered list of cards [pick, ...backups]
// where any one card satisfies it. Every function returns the same array
// reference when nothing changed, so callers can tell a no-op (e.g. a limit
// was hit) from an edit.

const fromCards = (cards: string[]): QueueSlot => ({
  card: cards[0],
  backups: cards.slice(1),
});

export const isPrimary = (slots: QueueSlot[], cardId: string) =>
  slots.some(({ card }) => card === cardId);

/** Add a card as a new pick at the end of the queue. */
export function addToQueue(slots: QueueSlot[], cardId: string): QueueSlot[] {
  if (isPrimary(slots, cardId) || slots.length >= rotoLimits.maxQueue)
    return slots;
  return [...slots, { card: cardId, backups: [] }];
}

/** Remove the card's pick from the queue if it's there, else queue it. */
export function toggleInQueue(
  slots: QueueSlot[],
  cardId: string,
): QueueSlot[] {
  return isPrimary(slots, cardId)
    ? slots.filter(({ card }) => card !== cardId)
    : addToQueue(slots, cardId);
}

/** A queued card's pick number, and its backup number when it's a backup (1-based). */
export type QueuedAs = { slot: number; backup?: number };

/** Where each queued card sits. A card that's a pick shows as the pick. */
export function indexQueue(slots: QueueSlot[]) {
  const index = new Map<string, QueuedAs>();
  slots.forEach((slot, slotIdx) =>
    slotCards(slot).forEach((cardId, cardIdx) => {
      const prev = index.get(cardId);
      if (!prev || (prev.backup && !cardIdx))
        index.set(cardId, {
          slot: slotIdx + 1,
          backup: cardIdx || undefined,
        });
    }),
  );
  return index;
}

/** Add a card as a backup of an existing pick. A card can back up many picks
 *  (and also be a pick itself), but only once per slot. */
export function addBackup(
  slots: QueueSlot[],
  slotIdx: number,
  cardId: string,
): QueueSlot[] {
  const slot = slots[slotIdx];
  if (
    !slot ||
    slotCards(slot).includes(cardId) ||
    slot.backups.length >= rotoLimits.maxBackups
  )
    return slots;
  return slots.map((s, i) =>
    i === slotIdx ? { ...s, backups: [...s.backups, cardId] } : s,
  );
}

export function removeSlot(slots: QueueSlot[], slotIdx: number): QueueSlot[] {
  return slotIdx < 0 || slotIdx >= slots.length
    ? slots
    : slots.filter((_, i) => i !== slotIdx);
}

/** Remove one card from a slot. Removing the pick promotes the first backup
 *  (or drops the slot when there are none). */
export function removeFromSlot(
  slots: QueueSlot[],
  slotIdx: number,
  cardIdx: number,
): QueueSlot[] {
  const slot = slots[slotIdx];
  const cards = slot && slotCards(slot);
  if (!cards || cardIdx < 0 || cardIdx >= cards.length) return slots;

  const rest = cards.filter((_, i) => i !== cardIdx);
  return rest.length
    ? slots.map((s, i) => (i === slotIdx ? fromCards(rest) : s))
    : removeSlot(slots, slotIdx);
}

/** Swap an item with its neighbor (returns the same list if it can't move). */
export const move = <T>(list: T[], from: number, delta: number) => {
  const to = from + delta;
  if (from < 0 || from >= list.length || to < 0 || to >= list.length)
    return list;
  const next = [...list];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
};

/** Move a whole pick up (-1) or down (+1) the queue. */
export function moveSlot(
  slots: QueueSlot[],
  slotIdx: number,
  delta: number,
): QueueSlot[] {
  return move(slots, slotIdx, delta);
}

/** Reorder within a slot; moving a backup above the pick makes it the pick. */
export function moveInSlot(
  slots: QueueSlot[],
  slotIdx: number,
  cardIdx: number,
  delta: number,
): QueueSlot[] {
  const slot = slots[slotIdx];
  if (!slot) return slots;
  const cards = slotCards(slot);
  const next = move(cards, cardIdx, delta);
  return next === cards
    ? slots
    : slots.map((s, i) => (i === slotIdx ? fromCards(next) : s));
}

/** Drop everything that's been taken. A slot whose pick is gone keeps its
 *  remaining backups (the first one becomes the pick); empty slots go away. */
export function cleanQueue(
  slots: QueueSlot[],
  isTaken: (cardId: string) => boolean,
): QueueSlot[] {
  let changed = false;
  const cleaned = slots.flatMap((slot) => {
    const live = slotCards(slot).filter((id) => !isTaken(id));
    if (live.length === slotCards(slot).length) return [slot];
    changed = true;
    return live.length ? [fromCards(live)] : [];
  });
  return changed ? cleaned : slots;
}
