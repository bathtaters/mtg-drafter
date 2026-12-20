import type { PackCard } from "types/setup";
import { nanoid } from "nanoid";
import { randomPop, shuffle } from "backend/libs/random";
import { urlLimits } from "assets/constants";

export const randomUrl = () => nanoid(urlLimits.minLength);

export const createPlayers = (playerCount: number) => {
  const indexes = shuffle([...Array(playerCount).keys()]);
  return indexes.map((index, i) => ({ name: `Player ${i + 1}`, index }));
};

export function createPacks(
  cardList: string[],
  packCount: number,
  packSize: number,
  foil = false,
) {
  if (packCount * packSize > cardList.length)
    throw new Error(
      `Not enough cards (${cardList.length}). Must have at least ${packCount * packSize} for this size game.`,
    );
  let packs: PackCard[][] = [],
    next: PackCard[] = [];
  for (let p = 0; p++ < packCount; next = []) {
    for (let c = 0; c++ < packSize; ) {
      next.push({ cardId: randomPop(cardList), foil });
    }
    packs.push(next);
  }
  return packs;
}
