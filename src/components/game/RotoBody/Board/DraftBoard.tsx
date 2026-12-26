import { useMemo, useState } from "react";
import type { BasicPlayer, CardOptions, GameCardFull } from "types/game";
import type { RotoPick, RotoState } from "types/roto";
import { getBgdColor } from "../../Card/RenderedCard/card.services";
import {
  BoardCellStyle,
  BoardScroller,
  BoardSection,
  SeatHeader,
} from "./BoardStyles";
import {
  PreviewButton,
  PreviewCard,
  SeatModeIcon,
} from "../RotoBodyStyles";
import { buildBoard, getPlayerPickList, roundLabel } from "./board.utils";
import { seatName } from "../../shared/roto.utils";
import { usePreviewLatch } from "../dismiss.hook";
import AnchoredPreview from "./AnchoredPreview";
import CopyTableButton from "../CopyTableButton";
import { buildPicksTable } from "../export.utils";

type Props = {
  players: BasicPlayer[];
  picks: RotoPick[];
  cards: Map<string, GameCardFull>;
  roundCount: number;
  state: RotoState;
  selfId?: string;
  cardOptions: CardOptions;
};

/** A previewed card and where its eye button is */
type Peek = { id: string; eye: HTMLElement };

export default function DraftBoard({
  players,
  picks,
  cards,
  roundCount,
  state,
  selfId,
  cardOptions,
}: Props) {
  const [seatId, setSeatId] = useState<string>();
  // A card's eye button previews the card beside it
  const peek = usePreviewLatch<Peek>();

  const board = useMemo(
    () => buildBoard(players, picks, roundCount),
    [players, picks, roundCount],
  );
  const seat = players.find(({ id }) => id === seatId);
  const seatCards = useMemo(
    () =>
      !seatId
        ? []
        : getPlayerPickList(picks, seatId).flatMap(({ cardId }) => {
            const card = cards.get(cardId);
            return card ? [card] : [];
          }),
    [seatId, picks, cards],
  );
  const shown = peek.shown;
  const preview = shown && cards.get(shown.id);
  const currentPick = state.picksMade + 1;

  return (
    <>
      <div className="flex justify-end pb-2">
        <CopyTableButton
          getTable={() => buildPicksTable(players, picks, cards, roundCount)}
        />
      </div>
      <BoardScroller>
        <thead>
          <tr>
            <th />
            {players.map((seat, idx) => (
              <SeatHeader
                key={seat.id}
                name={seatName(seat.name, idx)}
                icon={<SeatModeIcon seat={seat} className="h-3.5" />}
                isMine={seat.id === selfId}
                isCurrent={idx === state.currentIdx}
                isSelected={seat.id === seatId}
                isEmpty={!seat.sessionId}
                onClick={() =>
                  setSeatId((cur) => (cur === seat.id ? undefined : seat.id))
                }
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {board.map(({ round, ascending, cells }) => (
            <tr key={round}>
              <th className="whitespace-nowrap opacity-70 font-normal">
                {roundLabel({ round, ascending })}
              </th>
              {cells.map(({ playerId, n, pick }) => {
                const card = pick && cards.get(pick.cardId);
                const isCurrent =
                  state.started && !state.ended && n === currentPick;
                return (
                  <BoardCellStyle
                    key={playerId}
                    bgdClass={card ? getBgdColor(card.card) : undefined}
                    isCurrent={isCurrent}
                    isMine={playerId === selfId}
                    title={card ? card.card.name : `Pick #${n}`}
                  >
                    {card && (
                      <PreviewButton
                        active={peek.isLatched(pick.cardId)}
                        className="float-right -mr-1 -my-0.5 h-auto min-h-0 px-0.5"
                        onClick={(eye) =>
                          peek.toggle({
                            id: pick.cardId,
                            eye,
                          })
                        }
                        onHover={(over, eye) =>
                          peek.hover(
                            over
                              ? { id: pick.cardId, eye }
                              : undefined,
                          )
                        }
                      />
                    )}
                    <span className="opacity-50 mr-1">{`#${n}`}</span>
                    {card
                      ? card.card.faceName || card.card.name
                      : isCurrent
                        ? "On the clock"
                        : ""}
                  </BoardCellStyle>
                );
              })}
            </tr>
          ))}
        </tbody>
      </BoardScroller>

      <AnchoredPreview
        card={preview}
        anchor={shown?.eye}
        cardOptions={cardOptions}
      />

      {seat && (
        <BoardSection
          title={`${seat.name || "Player"}'s picks (${seatCards.length})`}
        >
          {seatCards.map((card) => (
            <PreviewCard key={card.id} card={card} cardOptions={cardOptions} />
          ))}
        </BoardSection>
      )}
    </>
  );
}
