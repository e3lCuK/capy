import type { Router } from "express";
import { areDebugRoutesEnabled } from "./debug-enabled";
import {
  debugMutateEconomyV3EnergyOrigin,
  EconomyV3EnergyOriginDebugError,
  parseDebugV3EnergyOriginBody,
} from "../services/economy-v3-energy-origin-debug";

function requireAuth(req: any, res: any, next: any) {
  const raw = req.session?.userId;
  if (raw == null || raw === "") {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const userId = Number(raw);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  req.userId = userId;
  next();
}

/**
 * POST /api/game/debug/economy-v3/energy-origin
 * Body: { action: "addFreeEnergy" | "addBackedEnergy", kind, seconds? }
 *
 * Debug-only origin mint. Default +1 game-second. Never writes production
 * settle / T(K) / Excess / farm-capital allocation.
 */
export function registerDebugEconomyV3EnergyOriginRoute(router: Router) {
  if (!areDebugRoutesEnabled()) return;

  router.post(
    "/game/debug/economy-v3/energy-origin",
    requireAuth,
    async (req: any, res) => {
      const userId = req.userId as number;
      const parsed = parseDebugV3EnergyOriginBody(req.body);
      if ("error" in parsed) {
        return res.status(400).json({ error: parsed.error });
      }

      try {
        const result = await debugMutateEconomyV3EnergyOrigin(userId, parsed);
        return res.json({
          success: true,
          v3Roots: result.v3Roots,
          kind: result.kind,
          action: result.action,
          sourceK: result.sourceK,
          requestedSeconds: result.requestedSeconds,
          appliedSeconds: result.appliedSeconds,
          origin: result.origin,
          farmK: result.farmK,
          clamp: result.clamp,
          game: { v3Roots: result.v3Roots },
        });
      } catch (err) {
        if (err instanceof EconomyV3EnergyOriginDebugError) {
          return res
            .status(err.status)
            .json({ error: err.message, code: err.code });
        }
        req.log.error({ err }, "debug economy-v3 energy-origin");
        return res.status(500).json({ error: "Internal server error" });
      }
    },
  );
}
