import "dotenv/config";
import { createApp } from "./app.js";
import { loadConfig } from "./shared/config.js";
import { createPool } from "./shared/database.js";

const config = loadConfig();
const pool = createPool(config.databaseUrl);
const app = createApp(config, pool);

app.listen(config.port, () => {
  console.log(`API listening on http://localhost:${String(config.port)}`);
});
