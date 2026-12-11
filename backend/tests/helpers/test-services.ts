import type { AppServices } from "../../src/app.js";
import { createLogsService } from "../../src/modules/logs/logs-service.js";
import type { LogsService } from "../../src/modules/logs/logs-service.js";
import { withLogging } from "../../src/modules/patients/logged-patients-service.js";
import { createFakeLogsRepository } from "./fake-logs-repository.js";
import { createTestPatientsService } from "./fake-patients-repository.js";

export function createTestLogsService(): LogsService {
  return createLogsService(createFakeLogsRepository());
}

// Same wiring as server.ts, with in-memory repositories.
export function createTestServices(): AppServices {
  const logs = createTestLogsService();
  return { patients: withLogging(createTestPatientsService(), logs), logs };
}
