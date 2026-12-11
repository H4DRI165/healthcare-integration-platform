import "dotenv/config";
import { createPool } from "../../src/shared/database.js";
import type { Pool } from "../../src/shared/database.js";

type Env = Record<string, string | undefined>;

// The tests TRUNCATE tables, so refuse to run against anything that is not
// clearly a test database.
export function getTestDatabaseUrl(env: Env = process.env): string {
  const url = env.TEST_DATABASE_URL?.trim();
  if (url === undefined || url === "") {
    throw new Error(
      "Missing TEST_DATABASE_URL in backend/.env. Create the hip_test database and set it (see backend/.env.example).",
    );
  }
  if (url === env.DATABASE_URL?.trim()) {
    throw new Error("TEST_DATABASE_URL must not be the same as DATABASE_URL");
  }
  let databaseName: string;
  try {
    databaseName = new URL(url).pathname.replace(/^\//, "");
  } catch {
    throw new Error(
      "TEST_DATABASE_URL is not a valid URL. URL-encode special characters in the password.",
    );
  }
  if (!databaseName.endsWith("_test")) {
    throw new Error(
      `Test database name must end with _test, got "${databaseName}"`,
    );
  }
  return url;
}

export function createTestPool(): Pool {
  return createPool(getTestDatabaseUrl());
}

// Empties every data table and restarts ids at 1. schema_migrations stays.
export async function resetTables(pool: Pool): Promise<void> {
  await pool.query(
    "TRUNCATE patients, observations, imaging_studies, integration_logs RESTART IDENTITY CASCADE",
  );
}
