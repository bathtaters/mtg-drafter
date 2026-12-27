import type { BoosterOptions, CubeOptions, RotoOptions } from "types/setup";
import type { GameOptions, CubeFile, BoosterBasic } from "types/setup";

export const getBoosterCode = (
  set: BoosterBasic["set"],
  boosterType: BoosterBasic["boosterType"],
) => `${set.code}:${boosterType}`;

const adaptCube = (
  { name, players, timer, packs, packSize }: GameOptions,
  file: CubeFile | null,
): CubeOptions => ({
  name,
  playerCount: +players,
  timer: +timer,
  roundCount: +packs,
  packSize: +packSize,
  cardList: file?.data?.accepted || [],
});

const adaptBooster = ({
  name,
  players,
  timer,
  packList,
  basics,
}: GameOptions): BoosterOptions => ({
  name,
  playerCount: +players,
  timer: +timer,
  packList,
  basics,
});

const adaptRoto = (
  { name, players, pickTimer, pickCount }: GameOptions,
  file: CubeFile | null,
): RotoOptions => ({
  name,
  playerCount: +players,
  timer: +pickTimer,
  pickCount: +pickCount,
  cardList: file?.data?.accepted || [],
});

export const adaptOptions = (options: GameOptions, file: CubeFile | null) =>
  options.type === "Cube"
    ? adaptCube(options, file)
    : options.type === "Rotisserie"
      ? adaptRoto(options, file)
      : adaptBooster(options);
