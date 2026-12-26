import { useState } from "react";
import type { BasicPlayer, CardOptions, Game, PackFull } from "types/game";
import type { RotoClockState, RotoPick } from "types/roto";
import { RotoTabs } from "types/roto";
import ContainerTabs from "../GameBody/ContainerTabs";
import { TimerStyle } from "../GameBody/GameBodyStyles";
import PoolBrowser from "./Pool/PoolBrowser";
import DraftBoard from "./Board/DraftBoard";
import PickBar from "./PickBar/PickBar";
import { TurnStripStyle } from "./RotoBodyStyles";
import usePoolBoard from "./pool.controller";
import { getTurnSummary } from "./turn.utils";

type Props = {
  game: Game;
  players: BasicPlayer[];
  packs: PackFull[];
  picks: RotoPick[];
  clock: RotoClockState | null;
  cardOptions: CardOptions;
};

const viewTabs = { pool: RotoTabs.pool, picks: RotoTabs.picks };

/** Follow a rotisserie draft without a seat: the pool and everyone's picks, read-only. */
export default function RotoViewer({ cardOptions, ...props }: Props) {
  const roto = usePoolBoard({ ...props, sort: cardOptions.sort });
  const [tab, selectTab] = useState<RotoTabs>(RotoTabs.picks);

  return (
    <div className="flex flex-col text-center w-full relative">
      <ContainerTabs
        tabs={viewTabs}
        selectedTab={tab}
        selectTab={selectTab}
        badges={{ [RotoTabs.pool]: String(roto.unclaimedCount) }}
      />
      <PickBar
        players={props.players}
        picks={props.picks}
        cards={roto.poolById}
        roundCount={props.game.roundCount}
        state={roto.state}
        cardOptions={cardOptions}
        className="hidden md:block mb-6 flex-shrink-0"
      />
      <TurnStripStyle
        className="md:hidden"
        {...getTurnSummary(
          roto.state,
          props.game.roundCount,
          roto.current?.name,
          !!roto.current?.autopick,
        )}
      />

      {tab === RotoTabs.pool ? (
        <PoolBrowser roto={roto} cardOptions={cardOptions} />
      ) : (
        <DraftBoard
          players={props.players}
          picks={props.picks}
          cards={roto.poolById}
          roundCount={props.game.roundCount}
          state={roto.state}
          cardOptions={cardOptions}
        />
      )}

      {typeof roto.countdown === "number" && (
        <TimerStyle
          seconds={roto.countdown}
          paused={roto.paused}
          turnOf={roto.current?.name ?? ""}
        />
      )}
    </div>
  );
}
