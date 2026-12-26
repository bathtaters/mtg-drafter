import type { BasicPlayer, CardOptions, GameCardFull } from "types/game";
import type { RotoPick, RotoState } from "types/roto";
import { useEffect, useMemo, useState } from "react";
import { getBgdColor } from "../../Card/RenderedCard/card.services";
import { PickCellStyle } from "../Board/BoardStyles";
import StopwatchIcon from "components/svgs/StopwatchIcon";
import AnchoredPreview from "../Board/AnchoredPreview";
import { seatName } from "../../shared/roto.utils";
import { RoundMarkerStyle, TileStyle, TrackInner, TrackStyle } from "./PickBarStyles";
import { getCurrentPick, getPickStream, getTrackOffset } from "./pickBar.utils";

type Props = {
  players: BasicPlayer[];
  picks: RotoPick[];
  cards: Map<string, GameCardFull>;
  roundCount: number;
  state: RotoState;
  selfId?: string;
  cardOptions: CardOptions;
  className?: string;
};

/** The draft as one stream of picks, rounds marked, the pick on the clock in the middle. */
export default function PickBar({
  players,
  picks,
  cards,
  roundCount,
  state,
  selfId,
  cardOptions,
  className,
}: Props) {
  const [peek, setPeek] = useState<{ id: string; el: HTMLElement }>();
  const items = useMemo(
    () => getPickStream(players, picks, roundCount),
    [players, picks, roundCount],
  );
  const currentN = getCurrentPick(state);
  // (The stream slides when a pick lands, which can leave the mouse's tile behind)
  useEffect(() => setPeek(undefined), [picks]);

  return (
    <TrackStyle className={className}>
      <TrackInner offset={getTrackOffset(items, currentN)}>
        {items.map((item) => {
          if (item.type === "round")
            return <RoundMarkerStyle key={`r${item.round}`} round={item.round} />;

          const card = item.pick && cards.get(item.pick.cardId);
          const isCurrent = state.started && !state.ended && item.n === currentN;
          const seat = seatName(players[item.seat]?.name, item.seat);
          return (
            <TileStyle key={item.n}>
              <PickCellStyle
                // (Made picks: solid outline, their colour only behind the card)
                className={`h-full overflow-hidden text-left flex flex-col gap-1 ${card ? "!border-solid" : ""}`}
                isCurrent={isCurrent}
                isMine={item.playerId === selfId}
                title={card ? `${seat}: ${card.card.name}` : `Pick #${item.n}: ${seat}`}
                onMouseEnter={
                  card
                    ? (ev) => setPeek({ id: card.id, el: ev.currentTarget })
                    : undefined
                }
                onMouseLeave={() => setPeek(undefined)}
              >
                <div className="truncate text-[11px] md:text-xs opacity-80">
                  <span className="opacity-60 mr-1">{`#${item.n}`}</span>
                  {seat}
                </div>
                {card ? (
                  <div
                    className={`flex-grow min-h-0 rounded px-1 py-0.5 text-ms ${getBgdColor(card.card)}`}
                  >
                    <span className="line-clamp-2">
                      {card.card.faceName || card.card.name}
                    </span>
                  </div>
                ) : (
                  isCurrent && (
                    <div className="flex items-center gap-1 italic opacity-70">
                      <StopwatchIcon className="h-4 w-auto shrink-0 stroke-secondary" />
                      On the clock
                    </div>
                  )
                )}
              </PickCellStyle>
            </TileStyle>
          );
        })}
      </TrackInner>

      <AnchoredPreview
        card={peek && cards.get(peek.id)}
        anchor={peek?.el}
        cardOptions={cardOptions}
      />
    </TrackStyle>
  );
}
