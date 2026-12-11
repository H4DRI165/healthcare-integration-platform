import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { Pool } from "./database.js";

const MIGRATION_FILE = /^\d{3}_.+\.sql$/;

// Applies every NNN_*.sql file in dir that is not yet recorded in
// schema_migrations, in file name order. Each file runs in one transaction.
// Returns the names of the files applied in this run.
export async function runMigrations(
  pool: Pool,
  dir: string,
): Promise<string[]> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename   text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const files = (await readdir(dir))
    .filter((name) => MIGRATION_FILE.test(name))
    .sort();

  const applied = await pool.query<{ filename: string }>(
    "SELECT filename FROM schema_migrations",
  );
  const done = new Set(applied.rows.map((row) => row.filename));

  const ran: string[] = [];
  for (const file of files) {
    if (done.has(file)) {
      continue;
    }
    const sql = await readFile(path.join(dir, file), "utf8");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query(
        "INSERT INTO schema_migrations (filename) VALUES ($1)",
        [file],
      );
      await client.query("COMMIT");
      ran.push(file);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
  return ran;
}
