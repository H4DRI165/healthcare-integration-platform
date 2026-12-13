import type { AppServices } from "../../src/app.js";
import { createAppServices } from "../../src/compose-services.js";
import { createLogsService } from "../../src/modules/logs/logs-service.js";
import type { LogsService } from "../../src/modules/logs/logs-service.js";
import { createFakeImagingStudiesRepository } from "./fake-imaging-studies-repository.js";
import { createFakeLogsRepository } from "./fake-logs-repository.js";
import { createFakeObservationsRepository } from "./fake-observations-repository.js";
import { createFakePatientsRepository } from "./fake-patients-repository.js";

export function createTestLogsService(): LogsService {
  return createLogsService(createFakeLogsRepository());
}

// Same wiring as server.ts, with in-memory repositories.
export function createTestServices(): AppServices {
  return createAppServices({
    patients: createFakePatientsRepository(),
    observations: createFakeObservationsRepository(),
    studies: createFakeImagingStudiesRepository(),
    logs: createFakeLogsRepository(),
    // Tests that upload a file replace this with their own fake.
    dcmtk: {
      dcm2json: () => Promise.reject(new Error("No fake dcm2json configured")),
    },
  });
}
