import "dotenv/config";
import { fileURLToPath } from "node:url";
import { loadConfig } from "./shared/config.js";
import { createPool } from "./shared/database.js";
import { runMigrations } from "./shared/migrations.js";

const config = loadConfig();
const pool = createPool(config.databaseUrl);
// backend/sql, found relative to this file in both src/ and dist/.
const sqlDir = fileURLToPath(new URL("../sql", import.meta.url));

try {
  const ran = await runMigrations(pool, sqlDir);
  console.log(
    ran.length === 0 ? "No new migrations." : `Applied: ${ran.join(", ")}`,
  );
} catch (error) {
  console.error("Migration failed:", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
