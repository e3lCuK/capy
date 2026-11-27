/**
 * Farm tutorial routes: rockets, yard cleaning, plant, rewind, and finish.
 * Finish is POST /game/tutorial/v3/complete.
 */

import { Router } from "express";
import {
  EconomyV3CapitalVaultError,
  plantTutorialSprout,
  rewindAbandonedTutorial,
} from "../services/economy-v3-capital-vault";
import {
  EconomyV3TutorialError,
  completeV3FarmTutorial,
  grantTutorialAppleBoost,
  grantTutorialFactoryBoost,
  grantTutorialWarehouseBoost,
} from "../services/economy-v3-tutorial";
import {
  EconomyV2ExcessSessionError,
  cancelTutorialDvorishcheMetelka,
  startTutorialDvorishcheMetelka,
} from "../services/economy-v2-excess-session";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  const userId = req.session?.userId;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  req.userId = String(userId);
  next();
}

/** Tutorial apple-tree accelerator: fill the sun cell row to 25s. */
router.post(
  "/game/tutorial/v3/apple-boost",
  requireAuth,
  async (req: any, res) => {
    try {
      const result = await grantTutorialAppleBoost(req.userId, Date.now());
      return res.json(result);
    } catch (err) {
      if (err instanceof EconomyV3TutorialError) {
        return res.status(err.status).json({ error: err.message, code: err.code });
      }
      req.log?.error({ err }, "Error boosting tutorial apple-tree energy");
      return res.status(500).json({ error: "Internal server error" });
    }
  },
);

/** Tutorial yard: start Metelka without filling other objects' energy. */
router.post(
  "/game/tutorial/v3/dvorishche-metelka",
  requireAuth,
  async (req: any, res) => {
    try {
      const result = await startTutorialDvorishcheMetelka(req.userId, Date.now());
      return res.json(result);
    } catch (err) {
      if (err instanceof EconomyV2ExcessSessionError) {
        return res.status(err.status).json({ error: err.message, code: err.code });
      }
      req.log?.error({ err }, "Error starting tutorial yard cleaning");
      return res.status(500).json({ error: "Internal server error" });
    }
  },
);

/** Tutorial yard: leave the attempt without a payout or the next speech. */
router.post(
  "/game/tutorial/v3/dvorishche-metelka/cancel",
  requireAuth,
  async (req: any, res) => {
    try {
      const result = await cancelTutorialDvorishcheMetelka(req.userId);
      return res.json(result);
    } catch (err) {
      if (err instanceof EconomyV2ExcessSessionError) {
        return res.status(err.status).json({ error: err.message, code: err.code });
      }
      req.log?.error({ err }, "Error cancelling tutorial yard cleaning");
      return res.status(500).json({ error: "Internal server error" });
    }
  },
);

/** Tutorial factory accelerator: fill the water cell row to 25s. */
router.post(
  "/game/tutorial/v3/factory-boost",
  requireAuth,
  async (req: any, res) => {
    try {
      const result = await grantTutorialFactoryBoost(req.userId, Date.now());
      return res.json(result);
    } catch (err) {
      if (err instanceof EconomyV3TutorialError) {
        return res.status(err.status).json({ error: err.message, code: err.code });
      }
      req.log?.error({ err }, "Error boosting tutorial factory energy");
      return res.status(500).json({ error: "Internal server error" });
    }
  },
);

/** Tutorial warehouse accelerator: fill the fertilizer cell row to 25s. */
router.post(
  "/game/tutorial/v3/warehouse-boost",
  requireAuth,
  async (req: any, res) => {
    try {
      const result = await grantTutorialWarehouseBoost(req.userId, Date.now());
      return res.json(result);
    } catch (err) {
      if (err instanceof EconomyV3TutorialError) {
        return res.status(err.status).json({ error: err.message, code: err.code });
      }
      req.log?.error({ err }, "Error boosting tutorial warehouse energy");
      return res.status(500).json({ error: "Internal server error" });
    }
  },
);

/**
 * Stage 11. Mark the tutorial finished and zero accumulated energy seconds.
 * Idempotent: a finished tutorial is not cleared again. Capital and warehouse
 * stock are not updated.
 */
router.post("/game/tutorial/v3/complete", requireAuth, async (req: any, res) => {
  try {
    const result = await completeV3FarmTutorial(req.userId, Date.now());
    return res.json(result);
  } catch (err) {
    if (err instanceof EconomyV3TutorialError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    req.log?.error({ err }, "Error completing the farm tutorial");
    return res.status(500).json({ error: "Internal server error" });
  }
});

/** First-line restart: return stranded tutorial capital to the safe. */
router.post("/game/tutorial/v3/rewind", requireAuth, async (req: any, res) => {
  try {
    const result = await rewindAbandonedTutorial(req.userId);
    return res.json(result);
  } catch (err) {
    if (err instanceof EconomyV3CapitalVaultError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    req.log?.error({ err }, "Error rewinding an abandoned tutorial");
    return res.status(500).json({ error: "Internal server error" });
  }
});

/** Unlock tree + underground after the player taps the plant pad. */
router.post("/game/tutorial/v3/plant-sprout", requireAuth, async (req: any, res) => {
  try {
    const result = await plantTutorialSprout(req.userId);
    return res.json(result);
  } catch (err) {
    if (err instanceof EconomyV3CapitalVaultError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    req.log?.error({ err }, "Error planting tutorial sprout");
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
