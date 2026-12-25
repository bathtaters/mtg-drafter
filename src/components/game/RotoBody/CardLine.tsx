import type { CardFull, PickInfo } from "types/game";
import type { QueuedAs } from "./Queue/queue.utils";
import { symbolFix } from "../Card/RenderedCard/card.services";

/** "Q3" = the 3rd queued pick; "B3" = a backup for it */
export const QueueBadge = ({ slot, backup }: QueuedAs) => (
  <span
    title={backup ? `Backup for queued pick ${slot}` : `Queued pick ${slot}`}
    className={`badge badge-sm shrink-0 ${backup ? "badge-outline badge-primary" : "badge-primary"}`}
  >
    {`${backup ? "B" : "Q"}${slot}`}
  </span>
);

export const AutopickBadge = () => (
  <span className="badge badge-error badge-sm shrink-0">autopick</span>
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
  compact,
}: {
  card?: Pick<CardFull, "name" | "type" | "manaCost">;
  /** Taken cards get a struck-out name and a badge (saying who, if known) */
  taken?: boolean;
  takenBy?: PickInfo[string];
  /** Where the card sits in the player's own queue */
  queued?: QueuedAs;
  /** This is the card the player's autopick would take */
  autopick?: boolean;
  /** Just cost + name: no column for the costs to line up in, no type line */
  compact?: boolean;
}) {
  return (
    <>
      <span className={`shrink-0 ${compact ? "" : "min-w-16"}`}>
        <ManaCost html={symbolFix(card?.manaCost ?? null, false)} />
      </span>
      <span className="min-w-0 flex-grow truncate">
        <span className={`font-medium ${taken ? "line-through" : ""}`}>
          {card?.name ?? "Loading…"}
        </span>
        {!compact && (
          <span className="ml-2 text-xs opacity-60">{card?.type}</span>
        )}
      </span>
      {autopick && <AutopickBadge />}
      {queued && <QueueBadge {...queued} />}
      {taken && (
        <span className="badge badge-ghost badge-sm shrink-0">
          {`${takenBy?.name || "Taken"}${takenBy?.pick ? ` #${takenBy.pick}` : ""}`}
        </span>
      )}
    </>
  );
}
