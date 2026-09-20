/**
 * POST /api/game/warehouse/use-gears  { count?: number }
 */

import { Router } from "express";
import { useWarehouseGears } from "../services/economy-v3-warehouse-spend";
import { EconomyV3WarehouseError } from "../services/economy-v3-warehouse";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  const userId = req.session?.userId;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  req.userId = String(userId);
  next();
}

router.post("/game/warehouse/use-gears", requireAuth, async (req: any, res) => {
  try {
    const count = req.body?.count ?? req.body?.spend ?? 1;
    const result = await useWarehouseGears(req.userId, count);
    return res.json(result);
  } catch (err) {
    if (err instanceof EconomyV3WarehouseError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    req.log?.error({ err }, "Error using warehouse gears");
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
