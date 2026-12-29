import type { Card, CardSet, Booster, GameCard } from "@prisma-gen/browser";
import type { ErrResponse, ListResponse } from "pages/api/setup/upload";
import type { BoosterType } from "./scryfall";
import type { BoosterConfig } from "./json";
import z from "backend/libs/validation";
import {
  boosterOptions,
  commonOptions,
  cubeOptions,
  rotoOptions,
} from "./setup.validation";

// -- BOOSTER PACKS PREFERENCE -- \\
// Use keys from MTGJSON Set.booster, ordered by preference [ most -> least ].

// -- RELATED/PARITAL TYPES -- \\

export const draftTypes = ["Cube", "Booster", "Rotisserie"] as const;
export type DraftType = (typeof draftTypes)[number];

export type PackCard = Pick<GameCard, "cardId" | "foil">;

// Booster structure from MTGJSON
export type BoosterData = Omit<BoosterConfig, "name">;
export type { BoosterPack, BoosterSheet } from "./json";

export type SetBooster = Omit<Booster, "data"> & {
  data: BoosterData;
  set: CardSet;
  cards: Record<string, Card>;
};

export type BoosterBasic = {
  boosterType: BoosterType;
  set: Pick<CardSet, "code" | "name" | "block">;
};

// -- USER OPTIONS -- \\

export type CubeOptions = z.infer<typeof cubeOptions>;
export type BoosterOptions = z.infer<typeof boosterOptions>;
export type RotoOptions = z.infer<typeof rotoOptions>;
export interface GenericOptions extends z.infer<typeof commonOptions> {
  roundCount: CubeOptions["roundCount"];
  packs: PackCard[][];
}

export type GameOptions = {
  type: DraftType;
  name: string;
  players: string;
  timer: string;
  packs: string;
  packSize: string;
  packList: string[];
  basics: boolean;
  pickCount: string;
  pickTimer: string;
};

// -- API TYPES -- \\

export type SetupProps = { setList: BoosterBasic[] };

export type UploadType = ListResponse | ErrResponse;

export type CubeFile = {
  name: string;
  data?: ListResponse;
  error?: ErrResponse["error"];
};
