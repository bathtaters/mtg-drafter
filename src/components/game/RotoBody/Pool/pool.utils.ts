// Filtering for the rotisserie card pool (pure functions)

/** Within one group, selected options are OR'd; groups are AND'd. */
export type PoolFilters = {
  /** Space-separated words; every word must appear in the name, type line or rules text */
  text: string;
  /** Hide cards that have already been picked */
  hideTaken: boolean;
  /** Card colors ("C" = colorless) */
  colors: ColorOption[];
  /** Card types ("Other" = none of the listed types) */
  types: TypeOption[];
  /** Mana values (7 means 7 or more) */
  values: number[];
  /** Rarities ("other" = bonus/special/unknown) */
  rarities: RarityOption[];
};

export const colorOptions = ["W", "U", "B", "R", "G", "C"] as const;
export const typeOptions = [
  "Creature",
  "Instant",
  "Sorcery",
  "Artifact",
  "Enchantment",
  "Planeswalker",
  "Land",
  "Battle",
  "Other",
] as const;
export const valueOptions = [0, 1, 2, 3, 4, 5, 6, 7] as const;
export const rarityOptions = [
  "common",
  "uncommon",
  "rare",
  "mythic",
  "other",
] as const;

export type ColorOption = (typeof colorOptions)[number];
export type TypeOption = (typeof typeOptions)[number];
export type RarityOption = (typeof rarityOptions)[number];

export const defaultPoolFilters: PoolFilters = {
  text: "",
  hideTaken: false,
  colors: [],
  types: [],
  values: [],
  rarities: [],
};

type Searchable = {
  name: string;
  colors?: string[];
  types?: string[];
  manaValue?: number | null;
  rarity?: string | null;
  flavorName?: string | null;
  faceName?: string | null;
  type?: string | null;
  text?: string | null;
  otherFaces?: { card: Searchable }[];
};

// Accents once split off by NFD (built from a string so no tool rewrites the escapes)
const COMBINING_MARKS = new RegExp("[\\u0300-\\u036f]", "g");

const normalize = (text: string) =>
  text.normalize("NFD").replace(COMBINING_MARKS, "").toLowerCase();

const haystacks = new WeakMap<object, string>();

/** All searchable text of a card (name, type line, rules text, other faces). */
export function getSearchText(card: Searchable): string {
  const cached = haystacks.get(card);
  if (cached !== undefined) return cached;

  const text = normalize(
    [
      card.name,
      card.flavorName,
      card.faceName,
      card.type,
      card.text,
      ...(card.otherFaces ?? []).map(({ card: face }) => getSearchText(face)),
    ]
      .filter(Boolean)
      .join("\n"),
  );
  haystacks.set(card, text);
  return text;
}

export const matchesText = (card: Searchable, text: string) => {
  const words = normalize(text).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const haystack = getSearchText(card);
  return words.every((word) => haystack.includes(word));
};

const mainTypes = new Set<string>(typeOptions.filter((t) => t !== "Other"));

const matchesColors = (card: Searchable, colors: ColorOption[]) =>
  !colors.length ||
  (card.colors?.length
    ? card.colors.some((c) => (colors as string[]).includes(c))
    : colors.includes("C"));

const matchesTypes = (card: Searchable, types: TypeOption[]) =>
  !types.length ||
  (card.types ?? []).some((t) => (types as string[]).includes(t)) ||
  (types.includes("Other") &&
    !(card.types ?? []).some((t) => mainTypes.has(t)));

/** Mana values 7 and up share one bucket. */
export const valueBucket = (manaValue?: number | null) =>
  Math.min(Math.floor(manaValue ?? 0), 7);

const matchesValues = (card: Searchable, values: number[]) =>
  !values.length ||
  (card.manaValue != null && values.includes(valueBucket(card.manaValue)));

const matchesRarities = (card: Searchable, rarities: RarityOption[]) =>
  !rarities.length ||
  rarities.includes(
    (rarityOptions as readonly string[]).includes(card.rarity ?? "")
      ? (card.rarity as RarityOption)
      : "other",
  );

export const filterPool = <
  C extends { playerId: string | null; card: Searchable },
>(
  cards: C[],
  filters: PoolFilters,
) =>
  cards.filter(
    ({ playerId, card }) =>
      (!filters.hideTaken || !playerId) &&
      matchesText(card, filters.text) &&
      matchesColors(card, filters.colors) &&
      matchesTypes(card, filters.types) &&
      matchesValues(card, filters.values) &&
      matchesRarities(card, filters.rarities),
  );

export const countActiveFilters = (filters: PoolFilters) =>
  (filters.text.trim() ? 1 : 0) +
  (filters.hideTaken ? 1 : 0) +
  (filters.colors.length ? 1 : 0) +
  (filters.types.length ? 1 : 0) +
  (filters.values.length ? 1 : 0) +
  (filters.rarities.length ? 1 : 0);

/** Add the option if missing, remove it if present. */
export const toggleOption = <T>(list: T[], option: T): T[] =>
  list.includes(option) ? list.filter((o) => o !== option) : [...list, option];
