import type { NextApiRequest, NextApiResponse } from "next";
import { newRotoGame } from "backend/services/setup/createGame";
import { getReqSessionId } from "backend/libs/auth";
import { rotoOptions } from "types/setup.validation";
import { metrics, withMetrics } from "backend/libs/metrics";

async function handler(
  req: NextApiRequest,
  res: NextApiResponse<{ url: string } | { message: string }>,
) {
  try {
    const body = rotoOptions.parse(req.body);
    const url = await newRotoGame(body, getReqSessionId(req, res));
    metrics.draftsStarted.inc({ kind: "rotisserie" });
    res.status(200).json({ url });
  } catch (err: any) {
    console.error("Error creating game", err);
    return res.status(400).json({ message: err.message || "Unknown Error" });
  }
}

export default withMetrics("/api/setup/roto", handler);
