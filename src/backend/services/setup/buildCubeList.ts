import type { Card } from "@prisma-gen/client";
import prisma from "../../libs/db";
import { normalizeName } from "../../utils/db/card.utils";
import { CUBE_LIST_END, setupLimits } from "assets/constants";

export const MAX_LIST_CARDS = Math.max(
  setupLimits.cubeSize.max,
  setupLimits.rotoSize.max,
);

const getBestMatch = (cards: Card[]) => {
  if (cards.length === 0) return;
  if (cards.length === 1) return cards[0];

  let result = cards.find(({ preferredArt }) => preferredArt);
  if (result) return result;

  result = cards.find(({ img }) => img);
  if (result) return result;

  return cards[0];
};

export default async function buildCubeList(
  cardNames: string[],
  callback?: (count: number) => void,
  callPercent: number = 10,
) {
  const callAt = callback && Math.floor(cardNames.length / (100 / callPercent));
  let accepted: string[] = [],
    rejected: string[] = [],
    count = 0;

  const end_idx = cardNames.findIndex((name) => CUBE_LIST_END.test(name));
  if (end_idx !== -1) cardNames = cardNames.slice(0, end_idx);

  cardNames = cardNames.filter((name) => name.trim() && !name.startsWith("#"));
  if (cardNames.length > MAX_LIST_CARDS)
    throw new Error(
      `Card list is too long (${cardNames.length.toLocaleString()} cards, max ${MAX_LIST_CARDS.toLocaleString()})`,
    );
  const listNames = cardNames.map((name) => name.trim());
  cardNames = cardNames.map(normalizeName);

  const cards = await prisma.card.findMany({
    where: { normalName: { in: [...new Set(cardNames)] } },
  });
  const printings = cards.reduce((byName, card) => {
    if (!card.normalName) return byName;
    const list = byName.get(card.normalName);
    if (list) list.push(card);
    else byName.set(card.normalName, [card]);
    return byName;
  }, new Map<string, Card[]>());

  cardNames.forEach((cardName, idx) => {
    const card = getBestMatch(printings.get(cardName) ?? []);

    if (card) accepted.push(card.uuid);
    else rejected.push(listNames[idx]); // (As written in the list)

    if (callAt && ++count % callAt === 0) callback(count);
  });

  return { accepted, rejected };
}
