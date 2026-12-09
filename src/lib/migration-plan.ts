// Migration registry + planning logic.
//
// The SQL files are imported with Vite's `?raw` loader so they are embedded in the built server
// bundle. The runtime image only contains `.output`, so reading `drizzle/migrations/*.sql` from
// disk at runtime would fail there.
import monetizationCoreSql from "../../drizzle/migrations/0007_monetization_core.sql?raw";
import monetizationReferralsSql from "../../drizzle/migrations/0008_monetization_referrals_applications.sql?raw";

export type Migration = {
  /** Ledger key. Must be stable: it is the primary key of public.schema_migrations. */
  name: string;
  sql: string;
};

/**
 * Migrations this app is allowed to apply on its own.
 *
 * Only the monetization migrations live here. The base schema (0000-0006) is managed outside the
 * app, so the app never touches it. Both files below are written to be re-runnable
 * (CREATE TABLE IF NOT EXISTS / DROP POLICY IF EXISTS / CREATE OR REPLACE / ON CONFLICT DO NOTHING),
 * so a partially applied database converges instead of erroring out.
 */
export const MIGRATIONS: readonly Migration[] = [
  { name: "0007_monetization_core", sql: monetizationCoreSql },
  { name: "0008_monetization_referrals_applications", sql: monetizationReferralsSql },
];

/**
 * Returns the migrations that still need to run, in declaration order.
 * Applied names are compared exactly; unknown ledger rows are ignored (older/newer migrations).
 */
export function planPendingMigrations(
  all: readonly Migration[],
  applied: readonly string[],
): Migration[] {
  const done = new Set(applied.map((name) => name.trim()).filter((name) => name.length > 0));
  return all.filter((migration) => migration.sql.trim().length > 0 && !done.has(migration.name));
}
