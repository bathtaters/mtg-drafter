import type { PoolFilters } from "./pool.utils";
import {
  colorOptions,
  rarityOptions,
  toggleOption,
  typeOptions,
  valueOptions,
} from "./pool.utils";
import { colorPip } from "components/base/styles/manaIcons";

type Props = {
  filters: PoolFilters;
  setFilters: (filters: Partial<PoolFilters>) => void;
  clearFilters: () => void;
  activeCount: number;
  /** Players can narrow the pool to their own cards */
  showMine?: boolean;
  /** (Remembered separately from the other filters, so Clear doesn't reset it) */
  hideTaken: boolean;
  setHideTaken: (hide: boolean) => void;
};

const colorName = {
  W: "White",
  U: "Blue",
  B: "Black",
  R: "Red",
  G: "Green",
  C: "Colorless",
} as const;

const Chip = ({
  active,
  label,
  title,
  children,
  onClick,
}: {
  active: boolean;
  label: string;
  title?: string;
  children?: React.ReactNode;
  onClick: () => void;
}) => (
  <button
    type="button"
    aria-pressed={active}
    aria-label={children ? label : undefined}
    title={children ? (title ?? label) : undefined}
    onClick={onClick}
    className={`btn btn-xs ${active ? "btn-secondary" : "btn-outline btn-secondary"}`}
  >
    {children ?? label}
  </button>
);

const Group = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <div
    className="flex flex-wrap items-center gap-1"
    role="group"
    aria-label={label}
  >
    <span className="w-20 text-left text-xs font-medium opacity-70">
      {label}
    </span>
    {children}
  </div>
);

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

/** Chips for color / type / mana value / rarity. Several chips in one row
 *  match any of them; different rows must all match. */
export default function PoolFilterBar({
  filters,
  setFilters,
  clearFilters,
  activeCount,
  showMine,
  hideTaken,
  setHideTaken,
}: Props) {
  return (
    <div className="flex flex-col gap-2 pt-3">
      <Group label="Show">
        <Chip
          label="Show taken"
          title="Include cards that have already been picked"
          active={!hideTaken}
          onClick={() => setHideTaken(!hideTaken)}
        >
          Show taken
        </Chip>
        {showMine && (
          <Chip
            label="Mine only"
            title="Only cards you've picked, your queue and backups, and your next autopick"
            active={filters.mine}
            onClick={() => setFilters({ mine: !filters.mine })}
          >
            Mine only
          </Chip>
        )}
      </Group>
      <Group label="Color">
        {colorOptions.map((color) => (
          <Chip
            key={color}
            label={colorName[color]}
            active={filters.colors.includes(color)}
            onClick={() =>
              setFilters({ colors: toggleOption(filters.colors, color) })
            }
          >
            <i
              className={`${colorPip[color.toLowerCase() as keyof typeof colorPip] ?? "ms ms-c"} ms-cost`}
            />
          </Chip>
        ))}
        <span className="mx-1 opacity-40">|</span>
        <Chip
          label="AND"
          title="Cards with all of the selected colors"
          active={filters.colorsAll}
          onClick={() => setFilters({ colorsAll: !filters.colorsAll })}
        >
          AND
        </Chip>
        <Chip
          label="ONLY"
          title="Cards with no colors besides the selected ones"
          active={filters.colorsOnly}
          onClick={() => setFilters({ colorsOnly: !filters.colorsOnly })}
        >
          ONLY
        </Chip>
      </Group>
      <Group label="Type">
        {typeOptions.map((type) => (
          <Chip
            key={type}
            label={type}
            active={filters.types.includes(type)}
            onClick={() =>
              setFilters({ types: toggleOption(filters.types, type) })
            }
          />
        ))}
      </Group>
      <Group label="Mana value">
        {valueOptions.map((value) => (
          <Chip
            key={value}
            label={value === 7 ? "7 or more" : `${value}`}
            title={value === 7 ? "Mana value 7 or more" : `Mana value ${value}`}
            active={filters.values.includes(value)}
            onClick={() =>
              setFilters({ values: toggleOption(filters.values, value) })
            }
          >
            {value === 7 ? "7+" : value}
          </Chip>
        ))}
      </Group>
      <Group label="Rarity">
        {rarityOptions.map((rarity) => (
          <Chip
            key={rarity}
            label={capitalize(rarity)}
            active={filters.rarities.includes(rarity)}
            onClick={() =>
              setFilters({ rarities: toggleOption(filters.rarities, rarity) })
            }
          />
        ))}
      </Group>
      <div className="text-left">
        <button
          type="button"
          className="btn btn-xs btn-ghost"
          disabled={!activeCount}
          onClick={clearFilters}
        >
          Clear filters
        </button>
      </div>
    </div>
  );
}
