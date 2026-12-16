import "dotenv/config";
import { createPool } from "../../src/shared/database.js";
import type { Pool } from "../../src/shared/database.js";

type Env = Record<string, string | undefined>;

// Database name from a URL, or null when the URL cannot be parsed.
function databaseNameOf(url: string): string | null {
  try {
    return new URL(url).pathname.replace(/^\//, "");
  } catch {
    return null;
  }
}

// The tests TRUNCATE tables, so refuse to run against anything that is not
// clearly a test database.
export function getTestDatabaseUrl(env: Env = process.env): string {
  const url = env.TEST_DATABASE_URL?.trim();
  if (url === undefined || url === "") {
    throw new Error(
      "Missing TEST_DATABASE_URL in backend/.env. Create the hip_test database and set it (see backend/.env.example).",
    );
  }
  const appUrl = env.DATABASE_URL?.trim();
  if (url === appUrl) {
    throw new Error("TEST_DATABASE_URL must not be the same as DATABASE_URL");
  }
  const databaseName = databaseNameOf(url);
  if (databaseName === null) {
    throw new Error(
      "TEST_DATABASE_URL is not a valid URL. URL-encode special characters in the password.",
    );
  }
  if (!databaseName.endsWith("_test")) {
    throw new Error(
      `Test database name must end with _test, got "${databaseName}"`,
    );
  }
  // Two different URLs (localhost vs 127.0.0.1, extra options) can reach the
  // same database. Equal names are refused, even across hosts: stricter on
  // purpose, because this guard protects against data loss.
  if (
    appUrl !== undefined &&
    appUrl !== "" &&
    databaseNameOf(appUrl) === databaseName
  ) {
    throw new Error(
      `TEST_DATABASE_URL and DATABASE_URL use the same database name "${databaseName}"`,
    );
  }
  return url;
}

// Asks the server which database the pool really reached. Runs before any
// migration or TRUNCATE, so a wrong target fails with no damage.
export async function assertTestDatabase(pool: Pool): Promise<void> {
  const result = await pool.query<{ name: string }>(
    "SELECT current_database() AS name",
  );
  const name = result.rows[0]?.name;
  if (name === undefined || !name.endsWith("_test")) {
    throw new Error(
      `Connected database must end with _test, got "${name ?? "unknown"}"`,
    );
  }
}

export function createTestPool(): Pool {
  return createPool(getTestDatabaseUrl());
}

// Empties every data table and restarts ids at 1. schema_migrations stays.
export async function resetTables(pool: Pool): Promise<void> {
  await assertTestDatabase(pool);
  await pool.query(
    "TRUNCATE patients, observations, imaging_studies, integration_logs RESTART IDENTITY CASCADE",
  );
}