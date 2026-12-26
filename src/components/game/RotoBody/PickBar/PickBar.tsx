import type { BasicPlayer, CardOptions, GameCardFull } from "types/game";
import type { RotoPick, RotoState } from "types/roto";
import { useEffect, useMemo, useState } from "react";
import { getBgdColor } from "../../Card/RenderedCard/card.services";
import { PickCellStyle, textOnBgd } from "../Board/BoardStyles";
import StopwatchIcon from "components/svgs/StopwatchIcon";
import AutoIcon from "components/svgs/AutoIcon";
import AnchoredPreview from "../Board/AnchoredPreview";
import { isAutopicking, seatName } from "../../shared/roto.utils";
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
          const player = players[item.seat];
          const seat = seatName(player?.name, item.seat);
          // Picks still to come: is that seat here, and will it pick by itself?
          const away = !card && !!player && !player.sessionId;
          const auto = !card && !!player && isAutopicking(player);
          return (
            <TileStyle key={item.n}>
              <PickCellStyle
                // (Made picks: solid outline, their colour only behind the card)
                className={`h-full overflow-hidden text-left flex flex-col gap-1 ${card ? "!border-solid" : ""}`}
                isCurrent={isCurrent}
                isMine={item.playerId === selfId}
                title={
                  card
                    ? `${seat}: ${card.card.name}`
                    : `Pick #${item.n}: ${seat}${away ? " (disconnected)" : ""}${auto ? " (autopick)" : ""}`
                }
                onMouseEnter={
                  card
                    ? (ev) => setPeek({ id: card.id, el: ev.currentTarget })
                    : undefined
                }
                onMouseLeave={() => setPeek(undefined)}
              >
                <div className="flex items-center text-[11px] md:text-xs opacity-80">
                  <span className="opacity-60 mr-1">{`#${item.n}`}</span>
                  <span className={`truncate ${away ? "line-through opacity-50" : ""}`}>
                    {seat}
                  </span>
                  {auto && (
                    <AutoIcon className="h-3 w-auto shrink-0 ml-0.5 stroke-current fill-none" />
                  )}
                </div>
                {card ? (
                  <div
                    className={`flex-grow min-h-0 rounded px-1 py-0.5 ${getBgdColor(card.card)} ${textOnBgd(getBgdColor(card.card))}`}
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
