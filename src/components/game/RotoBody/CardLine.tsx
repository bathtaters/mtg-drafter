import type { ReactNode } from "react";
import type { CardFull } from "types/game";
import { symbolFix } from "../Card/RenderedCard/card.services";

const ManaCost = ({ html }: { html: string }) =>
  html ? (
    <span
      className="shrink-0 whitespace-nowrap"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  ) : null;

/** One card as a line of text: mana cost, name, type and (if taken) who has it. */
export default function CardLine({
  card,
  taken,
  takenBy,
}: {
  card?: Pick<CardFull, "name" | "type" | "manaCost">;
  /** Taken cards get a struck-out name and a badge (saying who, if known) */
  taken?: boolean;
  takenBy?: ReactNode;
}) {
  return (
    <>
      <span className="min-w-16 shrink-0">
        <ManaCost html={symbolFix(card?.manaCost ?? null, false)} />
      </span>
      <span className="min-w-0 flex-grow truncate">
        <span className={`font-medium ${taken ? "line-through" : ""}`}>
          {card?.name ?? "Loading…"}
        </span>
        <span className="ml-2 text-xs opacity-60">{card?.type}</span>
      </span>
      {taken && (
        <span className="badge badge-ghost badge-sm shrink-0">{takenBy}</span>
      )}
    </>
  );
}
