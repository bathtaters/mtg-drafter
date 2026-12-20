// Filtering for the rotisserie card pool (pure functions)

export type PoolFilters = {
  /** Space-separated words; every word must appear in the name, type line or rules text */
  text: string;
  /** Hide cards that have already been picked */
  hideTaken: boolean;
};

export const defaultPoolFilters: PoolFilters = { text: "", hideTaken: false };

type Searchable = {
  name: string;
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

export const filterPool = <
  C extends { playerId: string | null; card: Searchable },
>(
  cards: C[],
  { text, hideTaken }: PoolFilters,
) =>
  cards.filter(
    ({ playerId, card }) =>
      (!hideTaken || !playerId) && matchesText(card, text),
  );

export const countActiveFilters = ({ text, hideTaken }: PoolFilters) =>
  (text.trim() ? 1 : 0) + (hideTaken ? 1 : 0);
