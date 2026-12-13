import type { Express } from "express";
import { createApp } from "../../src/app.js";
import type { AppServices } from "../../src/app.js";
import type { Config } from "../../src/shared/config.js";
import type { Db } from "../../src/shared/database.js";
import { testConfig } from "./test-config.js";
import { createTestServices } from "./test-services.js";

const okDb: Db = { query: () => Promise.resolve({}) };

export interface TestAppOptions {
  services?: AppServices;
  config?: Config;
}

export function buildTestApp(options: TestAppOptions = {}): Express {
  return createApp(
    options.config ?? testConfig,
    okDb,
    options.services ?? createTestServices(),
  );
}
