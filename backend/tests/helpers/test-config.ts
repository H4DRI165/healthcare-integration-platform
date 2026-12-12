import type { Config } from "../../src/shared/config.js";

// One Config for every test that builds the app without a real environment.
export const testConfig: Config = {
  port: 3000,
  corsOrigin: "http://localhost:5173",
  databaseUrl: "postgresql://unused",
  dcmtkPath: null,
  uploadMaxMb: 50,
  storageDir: "storage",
  tmpDir: "tmp",
};
