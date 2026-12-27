import type { BasicLands, BoardLands, GameCardFull } from "types/game";
import { colorOrder } from "assets/sort.constants";
import { sameValueObject } from "components/base/services/common.services";
import { getBoard } from "../../game/shared/game.utils";

const pipRegEx = /{([^}]+)}/g; // pip format: {<color>}

const landAlogrithm = (
  pips: BoardLands & { sum: number },
  landsNeeded: number,
) => {
  const shares = colorOrder.map(
    (c) =>
      pips.sum
        ? (landsNeeded * pips[c]) / pips.sum // ratio of colorPips to totalPips, scaled to landsNeeded
        : landsNeeded / colorOrder.length, // if no pips, use landsNeeded / # of colors (5)
  );
  const lands = shares.map(Math.floor);

  // Distribute remaining lands
  const leftOver = landsNeeded - lands.reduce((sum, n) => sum + n, 0);
  shares
    .map((share, idx) => ({ idx, remainder: share - lands[idx] }))
    .sort((a, b) => b.remainder - a.remainder || a.idx - b.idx)
    .slice(0, leftOver)
    .forEach(({ idx }) => lands[idx]++);

  return Object.fromEntries(
    colorOrder.map((c, idx) => [c, lands[idx]]),
  ) as BoardLands;
};

export default function getAutoLands(
  playerCards: GameCardFull[],
  deckSize: number,
  sideboardCount: number,
) {
  const mainDeck = getBoard(playerCards, "main");

  const landCount = deckSize - mainDeck.length;
  if (landCount < 1)
    return `Main-board (${mainDeck.length}) is larger than deck size (${deckSize}). Lands weren't updated.`;

  let result = { main: {}, side: {} } as BasicLands;
  result.main = landAlogrithm(countPips(mainDeck), landCount);
  colorOrder.forEach((c) => {
    result.side[c] = sideboardCount;
  });

  return result;
}

const blankCounter = sameValueObject<
  BoardLands & { lands: number; sum: number }
>([...colorOrder, "lands", "sum"], 0);

function countPips(cardList: GameCardFull[]) {
  let count = { ...blankCounter };

  cardList.forEach(({ card }) => {
    if (card.types.includes("Land")) count.lands++;
    if (!card.manaCost) return;

    for (
      let match: RegExpExecArray | null;
      (match = pipRegEx.exec(card.manaCost));
    ) {
      const pip = match[1].toLowerCase();
      for (let i = pip.length; i--; ) {
        if (pip.charAt(i) in count) count[pip.charAt(i) as keyof BoardLands]++;
      }
    }
  });

  count.sum = Object.keys(count).reduce(
    (sum, c) => (c.length === 1 ? sum + count[c] : sum),
    0,
  );
  return count;
}
