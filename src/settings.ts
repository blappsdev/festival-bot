import { getPool } from "./db.js";

// Runtime switches, changed from Discord instead of by redeploying. Held in
// memory and loaded once at startup; writes go to the database first.

const RIVALRIES_KEY = "rivalries_enabled";

let rivalries = true;

export async function loadSettings(): Promise<void> {
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS bot_setting (
      key text PRIMARY KEY,
      value text NOT NULL
    )
  `);
  const result = await pool.query("SELECT value FROM bot_setting WHERE key = $1", [RIVALRIES_KEY]);
  rivalries = result.rows.length === 0 || result.rows[0].value !== "off";
  console.log(`[settings] rivalries ${rivalries ? "on" : "off"}`);
}

export function rivalriesEnabled(): boolean {
  return rivalries;
}

export async function setRivalriesEnabled(enabled: boolean): Promise<void> {
  const pool = getPool();
  await pool.query(
    `INSERT INTO bot_setting (key, value) VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    [RIVALRIES_KEY, enabled ? "on" : "off"],
  );
  if (!enabled) {
    // Forget the last check, so the first one after turning back on only
    // records standings instead of alerting on everything that changed.
    await pool.query("UPDATE rivalry SET checked_at = NULL");
  }
  rivalries = enabled;
}
