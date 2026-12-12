/**
 * Copy the committed `v3_state_revision` onto the in-memory row before a
 * public snapshot is built.
 *
 * The number is assigned by the BEFORE UPDATE trigger, in the same write as
 * the rest of the row. This read must happen after that write and before the
 * response, so the client sees the revision that was just committed.
 * It does not touch `v3_generation_anchor_at`.
 */
export async function attachV3StateRevision(
  client: {
    query: (
      text: string,
      params?: unknown[],
    ) => Promise<{
      rows?: Array<{
        v3_state_revision?: unknown;
        v3_cycle_delta_tree_seconds?: unknown;
        v3_cycle_delta_storage_seconds?: unknown;
        v3_cycle_delta_juice_seconds?: unknown;
      }>;
    }>;
  },
  userId: string | number,
  row: {
    v3_state_revision?: unknown;
    v3_cycle_delta_tree_seconds?: unknown;
    v3_cycle_delta_storage_seconds?: unknown;
    v3_cycle_delta_juice_seconds?: unknown;
  },
): Promise<void> {
  const result = await client.query(
    `SELECT v3_state_revision,
            v3_cycle_delta_tree_seconds,
            v3_cycle_delta_storage_seconds,
            v3_cycle_delta_juice_seconds
     FROM game_state WHERE user_id = $1`,
    [String(userId)],
  );
  const loaded = result?.rows?.[0];
  if (loaded == null) return;
  const raw = loaded.v3_state_revision;
  if (raw != null && raw !== "") {
    const revision = Math.trunc(Number(raw));
    if (Number.isFinite(revision) && revision >= 0) {
      row.v3_state_revision = revision;
    }
  }
  if ("v3_cycle_delta_tree_seconds" in loaded) {
    row.v3_cycle_delta_tree_seconds = loaded.v3_cycle_delta_tree_seconds;
    row.v3_cycle_delta_storage_seconds = loaded.v3_cycle_delta_storage_seconds;
    row.v3_cycle_delta_juice_seconds = loaded.v3_cycle_delta_juice_seconds;
  }
}
