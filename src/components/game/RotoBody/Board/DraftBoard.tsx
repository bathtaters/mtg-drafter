import { useEffect, useMemo, useState } from "react";
import type { BasicPlayer, CardOptions, GameCardFull } from "types/game";
import type { RotoPick, RotoState } from "types/roto";
import { TabLabels } from "types/game";
import Card from "../../Card/Card";
import { getBgdColor } from "../../Card/RenderedCard/card.services";
import {
  BoardCellStyle,
  BoardScroller,
  AnchoredPreview,
  BoardSection,
  SeatHeader,
} from "../RotoBodyStyles";
import { PreviewButton } from "../Queue/QueueStyles";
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

/** A previewed card and where its eye button is */
type Peek = { id: string; rect: DOMRect };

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
  // A card's eye button: hovering it previews the card beside it, clicking keeps
  // it up (Esc, a click elsewhere or scrolling puts it away)
  const [hovered, setHovered] = useState<Peek>();
  const [latched, setLatched] = useState<Peek>();

  useEffect(() => {
    if (!latched) return;
    const close = () => setLatched(undefined);
    const onKey = (ev: KeyboardEvent) => ev.key === "Escape" && close();
    const onClick = (ev: MouseEvent) =>
      !(
        ev.target instanceof Element &&
        ev.target.closest("[data-preview-button]")
      ) && close();
    window.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    // (The preview stays where the eye was, so it goes when the eye moves)
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
      window.removeEventListener("scroll", close, true);
    };
  }, [latched]);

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
  const shown = hovered ?? latched;
  const preview = shown && cards.get(shown.id);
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
                  >
                    {card && (
                      <PreviewButton
                        active={latched?.id === pick.cardId}
                        className="float-right -mr-1 -my-0.5 h-auto min-h-0 px-0.5"
                        onClick={(eye) => {
                          setHovered(undefined);
                          setLatched((cur) =>
                            cur?.id === pick.cardId
                              ? undefined
                              : { id: pick.cardId, rect: eye.getBoundingClientRect() },
                          );
                        }}
                        onHover={(over, eye) =>
                          setHovered(
                            over
                              ? { id: pick.cardId, rect: eye.getBoundingClientRect() }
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
        anchor={shown?.rect}
        cardOptions={cardOptions}
      />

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
