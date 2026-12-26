import type { BasicPlayer, GameCardFull, PickInfo } from "types/game";
import type { QueueSlot, RotoPick } from "types/roto";
import { scryfallLink } from "assets/urls";
import { seatName, slotCards } from "../shared/roto.utils";
import { buildBoard, roundLabel } from "./Board/board.utils";

export type ExportCell = { text: string; href?: string };
/** Rows of cells; row 0 is the header */
export type ExportTable = ExportCell[][];

const plain = (...texts: string[]): ExportCell[] =>
  texts.map((text) => ({ text }));

const colorText = (card: GameCardFull["card"]) => (card.colors ?? []).join("");

const cardCell = (card: GameCardFull["card"], text: string): ExportCell => ({
  text,
  href: card.scryfallId ? scryfallLink(card.scryfallId) : undefined,
});

/** The Picks tab's grid: a row per round, a column per seat, "Card (colors)" in each cell. */
export function buildPicksTable(
  players: Pick<BasicPlayer, "id" | "name">[],
  picks: RotoPick[],
  cards: Map<string, GameCardFull>,
  roundCount: number,
): ExportTable {
  const header = plain(
    "Round",
    ...players.map(({ name }, idx) => seatName(name, idx)),
  );
  const rows = buildBoard(players, picks, roundCount).map(
    ({ round, ascending, cells }) => [
      ...plain(roundLabel({ round, ascending })),
      ...cells.map(({ pick }): ExportCell => {
        const card = pick && cards.get(pick.cardId)?.card;
        if (!card) return { text: "" };
        const colors = colorText(card);
        return cardCell(
          card,
          `${card.faceName || card.name}${colors ? ` (${colors})` : ""}`,
        );
      }),
    ],
  );
  return [header, ...rows];
}

/** The pool as listed (already filtered and sorted): one row per card. */
export function buildPoolTable(
  cards: GameCardFull[],
  pickInfo: PickInfo,
): ExportTable {
  const rows = cards.map(({ id, card }) => [
    cardCell(card, card.name),
    ...plain(
      colorText(card),
      card.type ?? "",
      card.manaValue == null ? "" : String(card.manaValue),
      pickInfo[id]?.name ?? "",
    ),
  ]);
  return [plain("Card", "Colors", "Type", "MV", "Picked by"), ...rows];
}

/** The private queue: a row per slot with its backups listed to the right. */
export const buildQueueTable = (
  slots: QueueSlot[],
  cards: Map<string, GameCardFull>,
): ExportTable => [
  plain("Queue Number", "Card Name", "Backup(s)"),
  ...slots.map((slot, idx) =>
    plain(
      String(idx + 1),
      ...slotCards(slot).map((id) => cards.get(id)?.card.name ?? ""),
    ),
  ),
];

/** Tab-separated text (tabs and line breaks inside a cell become spaces) */
export const toTsv = (table: ExportTable) =>
  table
    .map((row) =>
      row.map(({ text }) => text.replace(/[\t\r\n]+/g, " ")).join("\t"),
    )
    .join("\n");

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** An HTML table: spreadsheets paste it into cells and keep the links */
export const toHtmlTable = (table: ExportTable) =>
  `<table>${table
    .map((row, idx) => {
      const tag = idx === 0 ? "th" : "td";
      return `<tr>${row
        .map(({ text, href }) => {
          const label = escapeHtml(text);
          return `<${tag}>${
            href ? `<a href="${escapeHtml(href)}">${label}</a>` : label
          }</${tag}>`;
        })
        .join("")}</tr>`;
    })
    .join("")}</table>`;
