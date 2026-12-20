import { useMemo, useState } from "react";
import type { BasicPlayer, CardOptions, GameCardFull } from "types/game";
import type { RotoPick, RotoState } from "types/roto";
import { TabLabels } from "types/game";
import Card from "../../Card/Card";
import { getBgdColor } from "../../Card/RenderedCard/card.services";
import {
  BoardCellStyle,
  BoardScroller,
  BoardSection,
  PickNumber,
  RoundLabel,
  SeatHeader,
} from "../RotoBodyStyles";
import { buildBoard, getPlayerPickList } from "./board.utils";

type Props = {
  players: BasicPlayer[];
  picks: RotoPick[];
  pool: GameCardFull[];
  roundCount: number;
  state: RotoState;
  selfId?: string;
  cardOptions: CardOptions;
};

export default function DraftBoard({
  players,
  picks,
  pool,
  roundCount,
  state,
  selfId,
  cardOptions,
}: Props) {
  const [seatId, setSeatId] = useState<string>();
  const [previewId, setPreviewId] = useState<string>();

  const board = useMemo(
    () => buildBoard(players, picks, roundCount),
    [players, picks, roundCount],
  );
  const cards = useMemo(
    () => new Map(pool.map((card) => [card.id, card])),
    [pool],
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
  const preview = previewId ? cards.get(previewId) : undefined;
  const currentPick = state.picksMade + 1;

  return (
    <>
      <BoardScroller>
        <thead>
          <tr>
            <th />
            {players.map(({ id, name }, idx) => (
              <SeatHeader
                key={id}
                name={name || `Seat ${idx + 1}`}
                isMine={id === selfId}
                isCurrent={idx === state.currentIdx}
                isSelected={id === seatId}
                onClick={() =>
                  setSeatId((cur) => (cur === id ? undefined : id))
                }
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {board.map(({ round, ascending, cells }) => (
            <tr key={round}>
              <RoundLabel round={round} ascending={ascending} />
              {cells.map(({ seat: idx, playerId, n, pick }) => {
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
                    onClick={card ? () => setPreviewId(pick.cardId) : undefined}
                  >
                    <PickNumber n={n} />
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

      {preview && (
        <BoardSection title="Card">
          <Card
            card={preview.card}
            isFoil={preview.foil}
            showImage={cardOptions.showArt}
            className="w-card h-card text-card"
            container={TabLabels.pack}
            onClick={() => setPreviewId(undefined)}
          />
        </BoardSection>
      )}

      {seat && (
        <BoardSection
          title={`${seat.name || "Player"}'s picks (${seatCards.length})`}
        >
          {seatCards.map(({ id, foil, card }) => (
            <Card
              key={id}
              card={card}
              isFoil={foil}
              showImage={cardOptions.showArt}
              className="w-card h-card text-card"
              container={TabLabels.pack}
            />
          ))}
        </BoardSection>
      )}
    </>
  );
}
