import type { ReactNode } from "react";
import type { CardFull } from "types/game";
import { symbolFix } from "../Card/RenderedCard/card.services";

export type QueuedAs = { slot: number; backup?: number };

/** "Q3" = the 3rd queued pick; "B3" = a backup for it */
export const QueueBadge = ({ slot, backup }: QueuedAs) => (
  <span
    title={backup ? `Backup for queued pick ${slot}` : `Queued pick ${slot}`}
    className={`badge badge-sm shrink-0 ${backup ? "badge-outline badge-primary" : "badge-primary"}`}
  >
    {`${backup ? "B" : "Q"}${slot}`}
  </span>
);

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
  queued,
  autopick,
}: {
  card?: Pick<CardFull, "name" | "type" | "manaCost">;
  /** Taken cards get a struck-out name and a badge (saying who, if known) */
  taken?: boolean;
  takenBy?: ReactNode;
  /** Where the card sits in the player's own queue */
  queued?: QueuedAs;
  /** This is the card the player's autopick would take */
  autopick?: boolean;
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
      {autopick && <span className="badge badge-error badge-sm shrink-0">autopick</span>}
      {queued && <QueueBadge {...queued} />}
      {taken && (
        <span className="badge badge-ghost badge-sm shrink-0">{takenBy}</span>
      )}
    </>
  );
}
