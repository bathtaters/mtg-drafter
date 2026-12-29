import type { Prisma, Color, Rarity, Side } from "@prisma-gen/client";
import type { CardSet as JsonCard } from "../../../types/json";
import type { Layout } from "types/scryfall";
import { scryfallImageUrl } from "assets/urls";

// Fix for Unfinity name-sticker cards (Prefer ___ to "Name Sticker")
const replaceNameSticker = (name: string) =>
  name.replace(/["']Name Sticker["']|Name Sticker/g, "_____");

export const normalizeName = (
  name: string, // Standardize:
) =>
  replaceNameSticker(name)
    .replace(/\s\/\/\s.+$/, "") // - Multi-faced cards
    .trim()
    .replace(/\s\s+|-|&|and/g, " ") // - White-space/symbolic text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // - Modified letters (eg. accents)
    .replace(/[^a-zA-Z0-9 ]/g, "") // - All other symbols (eg. apostrophes)
    .toLowerCase(); // - Casing

/** Normalize name (for front) */
export const getNormalName = ({
  side,
  flavorName,
  asciiName,
  name,
}: {
  side?: string | null;
  flavorName?: string | null;
  asciiName?: string | null;
  name?: string | null;
}) =>
  !side || side === "a"
    ? normalizeName(flavorName || asciiName || name || "N/A")
    : null;

export const adaptCardToDb = ({
  uuid,
  name,
  number,
  flavorName,
  setCode,
  manaCost,
  type,
  text,
  power,
  toughness,
  loyalty,
  defense,
  rarity,
  colors,
  types,
  manaValue,
  identifiers,
  layout,
  faceName,
  side,
  asciiName,
}: JsonCard): Prisma.CardCreateManyInput => ({
  uuid,
  flavorName,
  setCode,
  manaCost,
  type,
  text,
  manaValue,
  faceName,

  name: replaceNameSticker(name || "N/A"),
  number: number || null,
  types: types || [],

  normalName: getNormalName({ side, flavorName, asciiName, name }),

  scryfallId: identifiers?.scryfallId,
  multiverseId: identifiers?.multiverseId,

  footer: toughness != null ? `${power}/${toughness}` : loyalty || defense,

  monoColor: !colors || colors.length !== 1 ? null : (colors[0] as Color),

  colors: colors ? (colors as Color[]) : [],
  rarity: rarity ? (rarity as Rarity) : null,
  side: side ? (side as Side) : null,
  layout: layout ? (layout as Layout) : null,
});

export const adaptFacesToDb = ({
  uuid,
  layout,
  side,
  otherFaceIds,
  identifiers,
}: JsonCard): Prisma.FaceInCardCreateManyInput[] => {
  const backImg =
    side === "a" && layout === "meld" && identifiers?.scryfallCardBackId
      ? scryfallImageUrl(identifiers.scryfallCardBackId, false)
      : null;
  return otherFaceIds
    ? otherFaceIds.map((cardId) => ({ selfId: uuid, cardId, backImg }))
    : [];
};

export const cardFilter = ({ layout, language }: JsonCard) =>
  layout !== "token" && language === "English";
