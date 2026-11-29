import type { Router } from "express";
import { pool } from "@workspace/db";
import { areDebugRoutesEnabled } from "./debug-enabled";
import { incomeHistoryDateNow } from "../services/income-history-date";
import { calcPlayerLevel } from "../services/economy-v2-care-xp";
import { confirmedTutorialResetAward } from "../services/debug-tutorial-reset-award";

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

/** Local-only: reset-growth + reset-tutorial for the debug panel. */
export function registerDebugResetRoutes(router: Router) {
  if (!areDebugRoutesEnabled()) return;

  router.post("/game/debug/reset-growth", requireAuth, async (req: any, res) => {
    const userId = req.userId as number;
    const gameUserId = String(userId);

    try {
      const result = await pool.query(
        `UPDATE game_state SET
           tree_growth_mm = 0,
           tree_growth_remainder = 0,
           tree_stage = 1,
           apple_progress = 0,
           v3_care_sun_session_stage = NULL,
           updated_at = NOW()
         WHERE user_id = $1`,
        [gameUserId],
      );
      if (result.rowCount === 0) return res.status(404).json({ error: "Not found" });

      if (process.env.NODE_ENV !== "production") {
        req.log.info({ userId }, "debug reset-growth");
      }

      return res.json({ success: true, treeGrowthMM: 0, treeGrowthRemainder: 0 });
    } catch (err) {
      req.log.error({ err }, "debug reset-growth");
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  /**
   * Wipe account progress then land in live play with tutorial skipped
   * (sprout planted, capital on chest, tutorial_done=true). One click for
   * local testing without replaying onboarding + tutorial.
   */
  router.post("/game/debug/reset-tutorial", requireAuth, async (req: any, res) => {
    const userId = req.userId as number;
    const gameUserId = String(userId);
    const capital = 10_000;
    const now = Date.now();

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const earnedRow = await client.query(
        `SELECT active_earned FROM accounts WHERE user_id = $1`,
        [userId],
      );
      const progressRow = await client.query(
        `SELECT player_xp FROM game_state WHERE user_id = $1`,
        [gameUserId],
      );
      const historyRow = await client.query(
        `SELECT amount, type, kind FROM income_history WHERE user_id = $1`,
        [userId],
      );
      const award = confirmedTutorialResetAward({
        activeEarned: earnedRow.rows[0]?.active_earned,
        playerXp: progressRow.rows[0]?.player_xp,
        history: historyRow.rows,
      });
      const playerLevel = calcPlayerLevel(award.xp);

      await client.query("DELETE FROM income_history WHERE user_id = $1", [
        userId,
      ]);
      await client.query("DELETE FROM game_state WHERE user_id = $1", [
        gameUserId,
      ]);
      await client.query("DELETE FROM accounts WHERE user_id = $1", [userId]);

      // Fresh post-tutorial chest. Earned ₽ and XP are the amounts already
      // credited; a reset does not grant anything of its own.
      await client.query(
        `INSERT INTO accounts(
           user_id, standard_balance, active_balance, vault_balance,
           standard_earned, active_earned, total_days_earned,
           start_date, starting_capital
         )
         VALUES($1, 0, $2, 0, 0, $3, 0, $4, $5)`,
        [userId, capital + award.money, award.money, now, capital],
      );
      await client.query(
        `INSERT INTO income_history(user_id, amount, type, kind, earned_date)
         VALUES ($1, $2, 'tutorial', 'credited', $3)`,
        [userId, award.money, incomeHistoryDateNow()],
      );
      await client.query(
        `INSERT INTO game_state(
           user_id, last_session_time, session_in_progress,
           current_session_water, current_session_sun, current_session_fertilizer,
           pending_base_reward, pending_bonus_reward,
           tutorial_done, sprout_planted,
           tree_growth_mm, tree_growth_remainder, total_apples, total_sessions,
           streak_days, last_streak_date,
           player_xp, player_level,
           v2_energy_anchor_at, v2_root_generation_progress, v2_root_ready_mask,
           v3_generation_progress, v3_generation_anchor_at,
           v2_excess_seconds, v2_excess_elapsed_ms, v2_excess_base_income
         )
         VALUES(
           $1, NULL, FALSE,
           FALSE, FALSE, FALSE,
           0, 0,
           TRUE, TRUE,
           1, 0, 0, 0,
           0, NULL,
           $4, $5,
           $2, 0, '0',
           0, $3,
           0, 0, 0
         )`,
        [gameUserId, now, new Date(now), award.xp, playerLevel],
      );

      await client.query("COMMIT");

      if (process.env.NODE_ENV !== "production") {
        req.log.info({ userId }, "debug reset-tutorial");
      }

      return res.json({
        success: true,
        tutorialDone: true,
        sproutPlanted: true,
        earnedMoney: award.money,
        earnedXp: award.xp,
      });
    } catch (err) {
      try {
        await client.query("ROLLBACK");
      } catch {
        /* ignore */
      }
      req.log.error({ err }, "debug reset-tutorial");
      return res.status(500).json({ error: "Internal server error" });
    } finally {
      client.release();
    }
  });
}
