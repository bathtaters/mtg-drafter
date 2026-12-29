import z, { fillAndLowerCaseObject, nanoId } from "backend/libs/validation";
import { Board, Color } from "generated/prisma/browser";
import { PlayerStatus } from "types/game";
import { commonOptions } from "./setup.validation";
import { setupLimits, urlLimits } from "assets/constants";

export const boardLands = z.object(
  fillAndLowerCaseObject(Color, z.number().nonnegative().int()),
);

export const authPassword = z.string().min(1).nullable();

const gameData = {
  session: nanoId(),
  url: nanoId(urlLimits.minLength),
  id: z.cuid2(),
  name: commonOptions.shape.name,
  round: z
    .number()
    .int()
    .nonnegative()
    .lte(setupLimits.packs.max + 1),
  status: z.enum(PlayerStatus),
  board: z.enum(Board),
  basics: z.object(fillAndLowerCaseObject(Board, boardLands)),
  idOrNum: z.union([z.cuid2(), z.number()]),
  bool: z.boolean().default(false),
};

export default gameData;

export const gameOptions = z.object({
  name: commonOptions.shape.name.optional(),
  hostId: gameData.session.optional(),
  url: gameData.url.optional(),
  timerBase: commonOptions.shape.timer.optional(),
});
