import type { ReactNode, HTMLProps } from "react";

type Value = HTMLProps<HTMLInputElement>["value"];
type ContainerProps = {
  caption?: ReactNode;
  value: Value;
  captionClass?: string;
  boxClass?: string;
  tooltip?: string;
  className?: string;
  children: ReactNode;
};

const MARKER_CHAR = "|";

export const RangeContainer = ({
  caption,
  value,
  tooltip,
  boxClass,
  captionClass = "text-lg",
  className,
  children,
}: ContainerProps) => (
  <div
    className={`${className ?? "px-4 pb-4 w-full"}${tooltip ? " tooltip tooltip-secondary" : ""}`}
    data-tip={tooltip}
  >
    {caption && (
      <label className="flex justify-between items-center py-2 px-1 select-none">
        <span className={`text-sm ${captionClass}`}>{caption}</span>
        <RangeValueBox value={value} className={boxClass} />
      </label>
    )}
    {children}
  </div>
);

export const RangeValueBox = ({
  value,
  className = "w-6",
}: {
  value: Value;
  className?: string;
}) => (
  <div
    className={`text-sm ${className} py-1 border border-base-content bg-base-300 rounded-lg`}
  >
    <div className="w-full text-center">{value || "-"}</div>
  </div>
);

export const RangeInputElem = (props: HTMLProps<HTMLInputElement>) => (
  <input
    className="range w-full range-sm md:range-md range-secondary disabled:cursor-not-allowed disabled:opacity-70"
    {...props}
    type="range"
  />
);

export function RangeStepMarkers({
  first,
  last,
  count,
}: {
  first?: string | number;
  last?: string | number;
  count: number;
}) {
  return (
    <div className="w-full flex justify-between text-xs px-2">
      <span className="w-1 overflow-visible">{first ?? MARKER_CHAR}</span>
      {count > 2 &&
        [...Array(count - 2)].map((_, idx) => (
          <span key={idx}>{MARKER_CHAR}</span>
        ))}
      <span className="w-1 overflow-visible">
        {last != null && last === first ? null : (last ?? MARKER_CHAR)}
      </span>
    </div>
  );
}

export function SpacedStepMarkers({
  min,
  max,
  every,
}: {
  min: number;
  max: number;
  every: number;
}) {
  const values = [min];
  for (let v = Math.ceil((min + 1) / every) * every; v < max; v += every)
    values.push(v);
  if (max > min) values.push(max);

  return (
    <div className="w-full text-xs px-2">
      <div className="relative h-4">
        {values.map((value, idx) => (
          <span
            key={value}
            className="absolute w-1 overflow-visible"
            style={{
              left: `calc(${(value - min) / (max - min || 1)} * (100% - 0.25rem))`,
            }}
          >
            {idx === 0 || idx === values.length - 1 ? value : MARKER_CHAR}
          </span>
        ))}
      </div>
    </div>
  );
}
