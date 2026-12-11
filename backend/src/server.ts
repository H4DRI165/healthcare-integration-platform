import "dotenv/config";
import { createApp } from "./app.js";
import { createPatientsRepository } from "./modules/patients/patients-repository.js";
import { createPatientsService } from "./modules/patients/patients-service.js";
import { loadConfig } from "./shared/config.js";
import { createPool } from "./shared/database.js";

const config = loadConfig();
const pool = createPool(config.databaseUrl);
const patientsService = createPatientsService(createPatientsRepository(pool));
const app = createApp(config, pool, patientsService);

app.listen(config.port, () => {
  console.log(`API listening on http://localhost:${String(config.port)}`);
});
