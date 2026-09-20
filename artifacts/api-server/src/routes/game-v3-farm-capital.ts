/**
 * POST /api/game/farm-capital/assign  { object, amount }
 * POST /api/game/farm-capital/transfer  { from, to, amount }
 */

import { Router } from "express";
import {
  EconomyV3FarmCapitalError,
  applyFarmCapitalAssign,
  applyFarmCapitalTransfer,
  assignFarmCapital,
  farmEnergyCapitalChanged,
  isFarmAssignableObject,
  isFarmCapitalObject,
  loadFarmCapitalForUser,
  parseFarmMoney,
  transferFarmCapital,
} from "../services/economy-v3-farm-capital";
import { settleAndPersistEconomyV3Roots } from "../services/economy-v3-roots-settle";
import { pool } from "@workspace/db";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  const userId = req.session?.userId;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  req.userId = String(userId);
  next();
}

router.post("/game/farm-capital/assign", requireAuth, async (req: any, res) => {
  try {
    const object = req.body?.object;
    const amount = parseFarmMoney(req.body?.amount);
    if (isFarmAssignableObject(object) && amount >= 0) {
      const preview = await loadFarmCapitalForUser(
        { query: (text, params) => pool.query(text, params) },
        req.userId,
      );
      const planned = applyFarmCapitalAssign(preview.capital, object, amount);
      if (farmEnergyCapitalChanged(preview.capital, planned)) {
        await settleAndPersistEconomyV3Roots(req.userId);
      }
    }
    const result = await assignFarmCapital(req.userId, req.body ?? {});
    return res.json(result);
  } catch (err) {
    if (err instanceof EconomyV3FarmCapitalError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    req.log?.error({ err }, "Error assigning farm capital");
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/game/farm-capital/transfer", requireAuth, async (req: any, res) => {
  try {
    const from = req.body?.from;
    const to = req.body?.to;
    const amount = parseFarmMoney(req.body?.amount);
    if (isFarmCapitalObject(from) && isFarmCapitalObject(to) && amount > 0) {
      const preview = await loadFarmCapitalForUser(
        { query: (text, params) => pool.query(text, params) },
        req.userId,
      );
      const planned = applyFarmCapitalTransfer(
        preview.capital,
        from,
        to,
        amount,
      );
      if (farmEnergyCapitalChanged(preview.capital, planned)) {
        // Old object K still applies to elapsed energy; then persist the move.
        await settleAndPersistEconomyV3Roots(req.userId);
      }
    }
    const result = await transferFarmCapital(req.userId, req.body ?? {});
    return res.json(result);
  } catch (err) {
    if (err instanceof EconomyV3FarmCapitalError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    req.log?.error({ err }, "Error transferring farm capital");
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
