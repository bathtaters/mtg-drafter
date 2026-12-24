// Filtering for the rotisserie card pool (pure functions)

/** Within one group, selected options are OR'd; groups are AND'd. */
export type PoolFilters = {
  /** Words, "quoted phrases" and name:/type:/text: terms; every term must match (see parseSearch) */
  text: string;
  /** Hide cards that have already been picked */
  hideTaken: boolean;
  /** Only the player's own cards: their picks, queue (with backups) and next autopick */
  mine: boolean;
  /** Card colors ("C" = colorless) */
  colors: ColorOption[];
  /** Cards must have every selected color (not just one of them) */
  colorsAll: boolean;
  /** Cards must have no colors besides the selected ones */
  colorsOnly: boolean;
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
  mine: false,
  colors: [],
  colorsAll: false,
  colorsOnly: false,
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

// Accents once split off by NFD
const COMBINING_MARKS = /[\u0300-\u036f]/g;

const normalize = (text: string) =>
  text.normalize("NFD").replace(COMBINING_MARKS, "").toLowerCase();

type Fields = { name: string; type: string; text: string; all: string };
const haystacks = new WeakMap<object, Fields>();

/** The searchable text of a card by field (other faces included). */
function getSearchText(card: Searchable): Fields {
  const cached = haystacks.get(card);
  if (cached) return cached;

  const faces = (card.otherFaces ?? []).map(({ card: face }) =>
    getSearchText(face),
  );
  const join = (own: (string | null | undefined)[], other: string[]) =>
    normalize([...own, ...other].filter(Boolean).join("\n"));
  const fields = {
    name: join(
      [card.name, card.flavorName, card.faceName],
      faces.map(({ name }) => name),
    ),
    type: join([card.type], faces.map(({ type }) => type)),
    text: join([card.text], faces.map(({ text }) => text)),
  };
  const found = {
    ...fields,
    all: [fields.name, fields.type, fields.text].join("\n"),
  };
  haystacks.set(card, found);
  return found;
}

const searchFields = {
  name: "name",
  n: "name",
  title: "name",
  type: "type",
  t: "type",
  text: "text",
  o: "text",
  oracle: "text",
  rules: "text",
} as const;

/** Split a search into terms. Words are separate terms (all must match), a
 *  "quoted phrase" is one, and `name:`/`type:`/`text:` (or `n:`/`title:`, `t:`, `o:`/`rules:`)
 *  limit a term to that field, e.g. `t:creature o:"enters the battlefield"`. */
export function parseSearch(text: string) {
  const terms: { field?: "name" | "type" | "text"; value: string }[] = [];
  for (const [, prefix, quoted, word] of text.matchAll(
    /(?:([a-z]+):)?(?:"([^"]*)(?:"|$)|(\S+))/gi,
  )) {
    const field = prefix
      ? searchFields[prefix.toLowerCase() as keyof typeof searchFields]
      : undefined;
    // (An unknown prefix is just part of the word)
    const value = normalize(
      (prefix && !field ? `${prefix}:` : "") + (quoted ?? word ?? ""),
    ).trim();
    if (value) terms.push({ field, value });
  }
  return terms;
}

type SearchTerm = ReturnType<typeof parseSearch>[number];

const matchesTerms = (card: Searchable, terms: SearchTerm[]) => {
  if (!terms.length) return true;
  const haystack = getSearchText(card);
  return terms.every(({ field, value }) =>
    haystack[field ?? "all"].includes(value),
  );
};

export const matchesText = (card: Searchable, text: string) =>
  matchesTerms(card, parseSearch(text));

const mainTypes = new Set<string>(typeOptions.filter((t) => t !== "Other"));

/** A card's colors or types, from every face */
const fromFaces = (card: Searchable, key: "colors" | "types") => [
  ...(card[key] ?? []),
  ...(card.otherFaces ?? []).flatMap(({ card: face }) => face[key] ?? []),
];

/** Any selected color by default; `all`: every selected color; `only`: no other
 *  colors (both: exactly these). Colorless cards need "C" (and nothing else, with `all`). */
const matchesColors = (
  card: Searchable,
  colors: ColorOption[],
  all = false,
  only = false,
) => {
  if (!colors.length) return true;
  const own = fromFaces(card, "colors");
  const picked = colors.filter((c) => c !== "C") as string[];
  if (!own.length) return colors.includes("C") && (!all || !picked.length);
  if (!picked.length) return false;
  if (only && own.some((c) => !picked.includes(c))) return false;
  return all
    ? picked.every((c) => own.includes(c))
    : own.some((c) => picked.includes(c));
};

const matchesTypes = (card: Searchable, types: TypeOption[]) => {
  if (!types.length) return true;
  const own = fromFaces(card, "types");
  return (
    own.some((t) => (types as string[]).includes(t)) ||
    (types.includes("Other") && !own.some((t) => mainTypes.has(t)))
  );
};

/** Mana values 7 and up share one bucket. */
const valueBucket = (manaValue?: number | null) =>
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

/** `mine`: who the player is and the cards they're after (for `filters.mine`) */
export const filterPool = <
  C extends { id: string; playerId: string | null; card: Searchable },
>(
  cards: C[],
  filters: PoolFilters,
  mine?: { playerId: string; cardIds: Set<string> },
) => {
  const terms = parseSearch(filters.text);
  return cards.filter(
    ({ id, playerId, card }) =>
      (!filters.hideTaken || !playerId) &&
      (!filters.mine ||
        (!!mine && (playerId === mine.playerId || mine.cardIds.has(id)))) &&
      matchesTerms(card, terms) &&
      matchesColors(card, filters.colors, filters.colorsAll, filters.colorsOnly) &&
      matchesTypes(card, filters.types) &&
      matchesValues(card, filters.values) &&
      matchesRarities(card, filters.rarities),
  );
};

export const countActiveFilters = (filters: PoolFilters) =>
  (filters.text.trim() ? 1 : 0) +
  (filters.mine ? 1 : 0) +
  (filters.colors.length ? 1 : 0) +
  (filters.types.length ? 1 : 0) +
  (filters.values.length ? 1 : 0) +
  (filters.rarities.length ? 1 : 0);

/** Add the option if missing, remove it if present. */
export const toggleOption = <T>(list: T[], option: T): T[] =>
  list.includes(option) ? list.filter((o) => o !== option) : [...list, option];
