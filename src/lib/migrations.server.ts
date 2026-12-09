// Applies the monetization migrations from inside the deployed server, so nobody has to paste SQL
// into the Supabase SQL editor.
//
// The connection string is read from the environment (Settings -> Environment variables). It is
// never logged, returned or written to the repository. When it is absent the runner is a no-op and
// the app keeps serving normally.
import postgres from "postgres";

import { MIGRATIONS, planPendingMigrations } from "./migration-plan";

const LEDGER_TABLE = "public.schema_migrations";
const ADVISORY_LOCK_KEY = "sidoo_schema_migrations";

export type MigrationRunStatus = {
  /** True when a connection string is configured. */
  configured: boolean;
  /** ISO timestamp of the last attempt, or null when never attempted. */
  ranAt: string | null;
  /** Migrations recorded in the ledger (whether applied now or by an earlier run). */
  applied: string[];
  /** Migrations still outstanding after the last attempt. */
  pending: string[];
  /** Migrations that failed in the last attempt, with a short reason. */
  failed: { name: string; error: string }[];
  /** Connection/ledger level failure (not a single migration). */
  error?: string;
};

const initialStatus: MigrationRunStatus = {
  configured: false,
  ranAt: null,
  applied: [],
  pending: MIGRATIONS.map((migration) => migration.name),
  failed: [],
};

let status: MigrationRunStatus = initialStatus;
let runPromise: Promise<MigrationRunStatus> | undefined;

function describeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

function connectionString(): string | undefined {
  const candidates = [
    process.env["DATABASE_URL"],
    process.env["LOVABLE_DB_MIGRATION_URL"],
    process.env["SUPABASE_DB_URL"],
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim().length > 0) return candidate.trim();
  }
  return undefined;
}

/** Last known migration status. Contains no connection details. */
export function getMigrationStatus(): MigrationRunStatus {
  return { ...status, applied: [...status.applied], pending: [...status.pending], failed: [...status.failed] };
}

/** True when a database connection string is configured for this process. */
export function isMigrationDatabaseConfigured(): boolean {
  return connectionString() !== undefined;
}

/**
 * Runs pending migrations once per process. Safe to call on every request: the work happens a
 * single time and later calls reuse the same promise.
 */
export function ensureMigrations(): Promise<MigrationRunStatus> {
  if (!runPromise) {
    runPromise = runMigrations().catch((error: unknown) => {
      const message = describeError(error);
      console.error(`[migrations] unexpected failure: ${message}`);
      status = { ...status, ranAt: new Date().toISOString(), error: message };
      return status;
    });
  }
  return runPromise;
}

async function runMigrations(): Promise<MigrationRunStatus> {
  const url = connectionString();
  if (!url) {
    status = {
      ...initialStatus,
      configured: false,
      ranAt: new Date().toISOString(),
      error: "DATABASE_URL is not set",
    };
    console.warn("[migrations] skipped: DATABASE_URL is not set");
    return status;
  }

  const sql = postgres(url, {
    max: 1,
    connect_timeout: 20,
    idle_timeout: 5,
    // Supabase requires TLS; "prefer" also works for a local/unencrypted Postgres used in tests.
    ssl: "prefer",
    onnotice: () => {},
  });

  try {
    await sql.unsafe(
      `create table if not exists ${LEDGER_TABLE} (
         name text primary key,
         applied_at timestamptz not null default now()
       )`,
    );

    const lockRows = await sql<{ locked: boolean }[]>`
      select pg_try_advisory_lock(hashtext(${ADVISORY_LOCK_KEY})) as locked
    `;
    if (lockRows[0]?.locked !== true) {
      console.warn("[migrations] another process is applying migrations; skipping this attempt");
      status = { ...status, configured: true, ranAt: new Date().toISOString() };
      return status;
    }

    try {
      const ledgerRows = await sql<{ name: string }[]>`select name from ${sql(LEDGER_TABLE)}`;
      const applied = ledgerRows.map((row) => String(row.name));
      const pending = planPendingMigrations(MIGRATIONS, applied);
      const failed: { name: string; error: string }[] = [];

      for (const migration of pending) {
        try {
          await sql.begin(async (tx) => {
            // Multi-statement SQL: postgres.js sends parameter-less unsafe queries over the simple
            // protocol, which allows several statements (including $$-quoted function bodies).
            await tx.unsafe(migration.sql);
            await tx`insert into public.schema_migrations (name) values (${migration.name})
                     on conflict (name) do nothing`;
          });
          applied.push(migration.name);
          console.log(`[migrations] applied ${migration.name}`);
        } catch (error) {
          const message = describeError(error);
          failed.push({ name: migration.name, error: message });
          console.error(`[migrations] failed ${migration.name}: ${message}`);
        }
      }

      status = {
        configured: true,
        ranAt: new Date().toISOString(),
        applied,
        pending: planPendingMigrations(MIGRATIONS, applied).map((migration) => migration.name),
        failed,
      };
      if (status.pending.length === 0 && failed.length === 0) {
        console.log("[migrations] up to date");
      }
      return status;
    } finally {
      await sql`select pg_advisory_unlock(hashtext(${ADVISORY_LOCK_KEY}))`.catch(() => undefined);
    }
  } catch (error) {
    const message = describeError(error);
    console.error(`[migrations] could not apply migrations: ${message}`);
    status = { ...status, configured: true, ranAt: new Date().toISOString(), error: message };
    return status;
  } finally {
    await sql.end({ timeout: 5 }).catch(() => undefined);
  }
}
