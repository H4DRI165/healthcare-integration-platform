import { fileURLToPath } from "node:url";
import { createPool } from "../../src/shared/database.js";
import { runMigrations } from "../../src/shared/migrations.js";
import { assertTestDatabase, getTestDatabaseUrl } from "../helpers/test-db.js";

// Runs once before all test files: brings the test database to the latest
// schema. Safe to repeat, because applied migrations are skipped.
export default async function setup(): Promise<void> {
  const pool = createPool(getTestDatabaseUrl());
  try {
    await assertTestDatabase(pool);
    // backend/sql, relative to backend/tests/setup.
    const sqlDir = fileURLToPath(new URL("../../sql", import.meta.url));
    await runMigrations(pool, sqlDir);
  } finally {
    await pool.end();
  }
}
