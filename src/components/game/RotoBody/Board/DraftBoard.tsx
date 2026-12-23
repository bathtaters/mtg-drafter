import { useEffect, useMemo, useState } from "react";
import type { BasicPlayer, CardOptions, GameCardFull } from "types/game";
import type { RotoPick, RotoState } from "types/roto";
import { TabLabels } from "types/game";
import Card from "../../Card/Card";
import { getBgdColor } from "../../Card/RenderedCard/card.services";
import {
  BoardCellStyle,
  BoardScroller,
  BoardSection,
  SeatHeader,
} from "../RotoBodyStyles";
import { buildBoard, getPlayerPickList } from "./board.utils";

type Props = {
  players: BasicPlayer[];
  picks: RotoPick[];
  cards: Map<string, GameCardFull>;
  roundCount: number;
  state: RotoState;
  selfId?: string;
  cardOptions: CardOptions;
};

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
  // Hovering previews a card; clicking one keeps it up until it's clicked again
  const [hoverId, setHoverId] = useState<string>();
  const [latchedId, setLatchedId] = useState<string>();

  useEffect(() => {
    if (!latchedId) return;
    const onKey = (ev: KeyboardEvent) =>
      ev.key === "Escape" && setLatchedId(undefined);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [latchedId]);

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
  const preview = cards.get(latchedId ?? hoverId ?? "");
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
              <th className="whitespace-nowrap opacity-70 font-normal">
                {`R${round} ${ascending ? "→" : "←"}`}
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
                    onClick={
                      card
                        ? () =>
                            setLatchedId((cur) =>
                              cur === pick.cardId ? undefined : pick.cardId,
                            )
                        : undefined
                    }
                    onHover={
                      card
                        ? (over) => setHoverId(over ? pick.cardId : undefined)
                        : undefined
                    }
                  >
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

      {preview && (
        <div className="fixed bottom-4 left-4 z-40 pointer-events-none">
          <Card
            card={preview.card}
            isFoil={preview.foil}
            showImage={cardOptions.showArt}
            className="w-card h-card text-card"
            container={TabLabels.pack}
          />
        </div>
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
