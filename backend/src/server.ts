import "dotenv/config";
import { createApp } from "./app.js";
import {
  createAppServices,
  createPostgresAdapters,
} from "./compose-services.js";
import {
  createDcmtkRunner,
  dcm2jsonMaxBufferBytes,
} from "./modules/dicom/dcmtk-runner.js";
import { loadConfig } from "./shared/config.js";
import { createPool } from "./shared/database.js";

const config = loadConfig();
const pool = createPool(config.databaseUrl);

const dcmtk = createDcmtkRunner({
  dcmtkPath: config.dcmtkPath,
  maxBufferBytes: dcm2jsonMaxBufferBytes(config.uploadMaxMb),
});
const app = createApp(
  config,
  pool,
  createAppServices(createPostgresAdapters(pool, dcmtk)),
);

// No auth (ADR-010): listen on loopback only, never on the network.
const HOST = "127.0.0.1";
app.listen(config.port, HOST, () => {
  console.log(`API listening on http://${HOST}:${String(config.port)}`);
});
