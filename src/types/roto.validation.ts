import z from "backend/libs/validation";
import gameData from "./game.validation";
import { rotoLimits, setupLimits } from "assets/constants";

const cardId = gameData.id;

export const queueSlots = z
  .array(
    z.object({
      card: cardId,
      backups: z.array(cardId).max(rotoLimits.maxBackups),
    }),
  )
  .max(rotoLimits.maxQueue);

export const pickNumber = z.number().int().positive();

export const playerOrder = z
  .array(gameData.id)
  .min(1)
  .max(setupLimits.players.max);
