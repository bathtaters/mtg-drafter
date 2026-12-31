import type { PickInfoHook, PackViewerHook } from "./packViewer.controller";
import type { BasicPlayer, CardOptions, Game, PackFull } from "types/game";
import { TabLabels } from "types/game";
import CardContainer from "../CardContainer/CardContainer";
import PackViewerForm from "./PackViewerForm";
import { ViewPackButton } from "./PackViewerStyles";

type Props = {
  data: PackViewerHook;
  packs?: PackFull[];
  cardOptions: CardOptions;
  players?: BasicPlayer[];
  game?: Partial<Game>;
  pickInfo?: PickInfoHook;
  boardsOnly?: boolean;
};

export default function PackViewer({
  packs,
  cardOptions,
  players,
  game,
  pickInfo,
  data,
  boardsOnly,
}: Props) {
  const { pack, round, packVisible, viewPack, selectedPlayer, viewType } = data;

  return (
    <CardContainer
      type={!packVisible ? "select" : (viewType ?? TabLabels.pack)}
      name={
        packVisible
          ? players?.find(({ id }) => id === selectedPlayer)?.name
          : null
      }
      round={round}
      cards={packVisible ? pack || [] : undefined}
      cardOptions={cardOptions}
      overrideBody={
        !packVisible &&
        players &&
        packs && (
          <PackViewerForm
            players={players}
            game={game}
            boardsOnly={boardsOnly}
            {...data}
          />
        )
      }
      pickInfo={pickInfo?.data}
    >
      {packVisible ? (
        <ViewPackButton
          label="packHide"
          error={pickInfo?.error}
          isLoading={pickInfo?.isLoading}
          onClick={() => viewPack(false)}
        />
      ) : (
        <ViewPackButton
          label="packShow"
          error={pickInfo?.error}
          isLoading={pickInfo?.isLoading}
          disabled={pickInfo?.isLoading || !selectedPlayer || !viewType}
          onClick={() => viewPack(true)}
        />
      )}
    </CardContainer>
  );
}
