import type { GameCardFull } from "types/game";
import type { QueueSlot } from "types/roto";
import { normalizeName } from "backend/utils/db/card.utils";
import { slotCards } from "../../shared/roto.utils";
import { addBackup, addToQueue } from "./queue.utils";

// A queue as text: a line per slot, "Pick | Backup | Backup"

const SEPARATOR = " | ";

export const queueToText = (
  slots: QueueSlot[],
  cards: Map<string, GameCardFull>,
) =>
  slots
    .map((slot) =>
      slotCards(slot)
        .map((id) => cards.get(id)?.card.name ?? "")
        .filter(Boolean)
        .join(SEPARATOR),
    )
    .filter(Boolean)
    .join("\n");

/** Pool card ids by normalized name (same matching as the cube list upload) */
function indexByName(cards: Map<string, GameCardFull>) {
  const byName = new Map<string, string[]>();
  cards.forEach(({ id, card }) => {
    const names = new Set([normalizeName(card.name), card.normalName]);
    names.forEach((name) => {
      if (!name) return;
      const ids = byName.get(name);
      if (ids) ids.push(id);
      else byName.set(name, [id]);
    });
  });
  return byName;
}

/** Read a queue from text. Unknown and taken cards are skipped (and listed);
 *  the queue limits apply as when queueing by hand. */
export function parseQueueText(
  text: string,
  cards: Map<string, GameCardFull>,
  isTaken: (cardId: string) => boolean,
) {
  const byName = indexByName(cards);
  const unknown: string[] = [];
  const taken: string[] = [];

  let slots: QueueSlot[] = [];
  text
    .split(/\r?\n|\r/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .forEach((line) => {
      let slotIdx = -1;
      line
        .split(/\s*\|\s*/)
        .filter(Boolean)
        .forEach((name) => {
          const ids = byName.get(normalizeName(name));
          // (Duplicates in the pool: prefer a copy that's still there)
          const id = ids?.find((id) => !isTaken(id)) ?? ids?.[0];
          if (!id) return unknown.push(name);
          if (isTaken(id)) return taken.push(name);

          if (slotIdx < 0) {
            const next = addToQueue(slots, id);
            if (next !== slots) slotIdx = next.length - 1;
            slots = next;
          } else slots = addBackup(slots, slotIdx, id);
        });
    });

  return { slots, unknown, taken };
}
