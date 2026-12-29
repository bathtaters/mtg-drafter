import type { Board, Card } from "@prisma-gen/browser";
import type { Game, BoardLands, BasicLands, PlayerFull } from "types/game";
import { deckSort } from "components/base/services/cardSort.services";
import downloadTextFile from "components/base/libs/download";
import { copyRichText } from "components/base/libs/share";
import { colorOrder, landNames } from "assets/sort.constants";

const deckFileName = (game: Game, player: PlayerFull) =>
  `${player?.name || "Player"} - ${game?.name || "Draft"} Deck`;

const basicLandText = (lands: BoardLands, preLineBreak = true) => {
  const list = colorOrder
    .filter((c) => lands[c])
    .map((c) => `${lands[c]} ${landNames[c]}`);
  return list.length ? `${preLineBreak ? "\n" : ""}${list.join("\n")}\n` : "";
};

const formatDeckFile = (main: string[], side: string[], lands: BasicLands) =>
  `${main.join("\n")}${basicLandText(lands.main, !!main.length)}\nSideboard\n${side.join("\n")}${basicLandText(lands.side, !!side.length)}`;

export type DeckFormat = "text" | "arena";
export type ExportOptions = { format: DeckFormat; excludeBasics: boolean };

export const defaultExport: ExportOptions = {
  format: "text",
  excludeBasics: false,
};

const basicNames = Object.values(landNames) as string[];

export const isDraftedBasic = ({ name }: Pick<Card, "name">) =>
  basicNames.includes(name);

const arenaLandText = (lands: BoardLands) =>
  colorOrder.filter((c) => lands[c]).map((c) => `${lands[c]} ${landNames[c]}`);

/** Arena import: "2 Name (SET) 123" */
const arenaCardText = (cards: Card[]) => {
  const counts = new Map<string, { card: Card; count: number }>();
  cards.forEach((card) => {
    const key = `${card.name}|${card.setCode}|${card.number}`;
    const entry = counts.get(key);
    if (entry) entry.count++;
    else counts.set(key, { card, count: 1 });
  });
  return [...counts.values()].map(
    ({ card, count }) =>
      `${count} ${card.name}${card.setCode && card.number ? ` (${card.setCode}) ${card.number}` : ""}`,
  );
};

const formatArenaFile = (main: Card[], side: Card[], lands: BasicLands) => {
  const deck = [...arenaCardText(main), ...arenaLandText(lands.main)];
  const sideboard = [...arenaCardText(side), ...arenaLandText(lands.side)];
  return `Deck\n${deck.join("\n")}\n${sideboard.length ? `\nSideboard\n${sideboard.join("\n")}\n` : ""}`;
};

export function buildDeckExport(
  { game, player }: { game: Game; player: PlayerFull },
  { format, excludeBasics }: ExportOptions = defaultExport,
) {
  let cardList: { [board in Board]: Card[] } = { main: [], side: [] };

  player.cards.forEach(({ board, card }) => {
    if (!excludeBasics || !isDraftedBasic(card)) cardList[board].push(card);
  });

  Object.values(cardList).forEach((list) => list.sort(deckSort));

  const lands = player.basics as BasicLands;
  return {
    filename: deckFileName(game, player),
    text:
      format === "arena"
        ? formatArenaFile(cardList.main, cardList.side, lands)
        : formatDeckFile(
            cardList.main.map(({ name }) => name),
            cardList.side.map(({ name }) => name),
            lands,
          ),
  };
}

export default function downloadDeck(
  deck: { game: Game; player: PlayerFull },
  options?: ExportOptions,
) {
  const { filename, text } = buildDeckExport(deck, options);
  downloadTextFile(filename, text);
}

export const copyDeck = (
  deck: { game: Game; player: PlayerFull },
  options?: ExportOptions,
) => copyRichText(buildDeckExport(deck, options).text);
