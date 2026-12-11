import "dotenv/config";
import { createApp } from "./app.js";
import { loadConfig } from "./shared/config.js";

const config = loadConfig();
const app = createApp(config);

app.listen(config.port, () => {
  console.log(`API listening on http://localhost:${String(config.port)}`);
});
