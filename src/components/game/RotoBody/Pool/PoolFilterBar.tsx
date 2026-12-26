import type { PoolFilters } from "./pool.utils";
import {
  colorOptions,
  rarityOptions,
  typeOptions,
  valueOptions,
} from "./pool.utils";
import { colorPip } from "components/base/styles/manaIcons";
import { FilterChip, FilterGroup } from "./PoolStyles";
import {
  camelToTitle,
  toggleOption,
} from "components/base/services/common.services";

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
      <FilterGroup label="Show">
        <FilterChip
          label="Show taken"
          title="Include cards that have already been picked"
          active={!hideTaken}
          onClick={() => setHideTaken(!hideTaken)}
        />
        {showMine && (
          <FilterChip
            label="Mine only"
            title="Only cards you've picked, your queue and backups, and your next autopick"
            active={filters.mine}
            onClick={() => setFilters({ mine: !filters.mine })}
          />
        )}
      </FilterGroup>
      <FilterGroup label="Color">
        {colorOptions.map((color) => (
          <FilterChip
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
          </FilterChip>
        ))}
        <span className="mx-1 opacity-40">|</span>
        <FilterChip
          label="AND"
          title="Cards with all of the selected colors"
          active={filters.colorsAll}
          onClick={() => setFilters({ colorsAll: !filters.colorsAll })}
        />
        <FilterChip
          label="ONLY"
          title="Cards with no colors besides the selected ones"
          active={filters.colorsOnly}
          onClick={() => setFilters({ colorsOnly: !filters.colorsOnly })}
        />
      </FilterGroup>
      <FilterGroup label="Type">
        {typeOptions.map((type) => (
          <FilterChip
            key={type}
            label={type}
            active={filters.types.includes(type)}
            onClick={() =>
              setFilters({ types: toggleOption(filters.types, type) })
            }
          />
        ))}
      </FilterGroup>
      <FilterGroup label="Mana value">
        {valueOptions.map((value) => (
          <FilterChip
            key={value}
            label={value === 7 ? "7 or more" : `${value}`}
            title={value === 7 ? "Mana value 7 or more" : `Mana value ${value}`}
            active={filters.values.includes(value)}
            onClick={() =>
              setFilters({ values: toggleOption(filters.values, value) })
            }
          >
            {value === 7 ? "7+" : value}
          </FilterChip>
        ))}
      </FilterGroup>
      <FilterGroup label="Rarity">
        {rarityOptions.map((rarity) => (
          <FilterChip
            key={rarity}
            label={camelToTitle(rarity)}
            active={filters.rarities.includes(rarity)}
            onClick={() =>
              setFilters({ rarities: toggleOption(filters.rarities, rarity) })
            }
          />
        ))}
      </FilterGroup>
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
