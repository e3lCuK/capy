/**
 * POST /api/game/factory/fill
 * POST /api/game/factory/load-apples  { count?: number }
 * POST /api/game/factory/unload-apples { count?: number }
 */

import { Router } from "express";
import {
  fillFactoryApples,
  loadFactoryApples,
  unloadFactoryApples,
} from "../services/economy-v3-factory-load";
import { EconomyV3FactoryError } from "../services/economy-v3-juice-production";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  const userId = req.session?.userId;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  req.userId = String(userId);
  next();
}

router.post("/game/factory/fill", requireAuth, async (req: any, res) => {
  try {
    // The server chooses how many free slots to fill. The body is ignored.
    const result = await fillFactoryApples(req.userId);
    return res.json(result);
  } catch (err) {
    if (err instanceof EconomyV3FactoryError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    req.log?.error({ err }, "Error filling factory apples");
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/game/factory/load-apples", requireAuth, async (req: any, res) => {
  try {
    const result = await loadFactoryApples(req.userId, req.body?.count ?? 3);
    return res.json(result);
  } catch (err) {
    if (err instanceof EconomyV3FactoryError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    req.log?.error({ err }, "Error loading factory apples");
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/game/factory/unload-apples", requireAuth, async (req: any, res) => {
  try {
    const result = await unloadFactoryApples(req.userId, req.body?.count ?? 3);
    return res.json(result);
  } catch (err) {
    if (err instanceof EconomyV3FactoryError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    req.log?.error({ err }, "Error unloading factory apples");
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
