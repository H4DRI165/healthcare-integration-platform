import cors from "cors";
import express from "express";
import type { Express } from "express";
import { createLogsRouter } from "./modules/logs/logs-route.js";
import type { LogsService } from "./modules/logs/logs-service.js";
import { createFhirRouter } from "./modules/fhir/fhir-route.js";
import type { ObservationsService } from "./modules/fhir/observations-service.js";
import { createPatientsRouter } from "./modules/patients/patients-route.js";
import type { PatientsService } from "./modules/patients/patients-service.js";
import type { Config } from "./shared/config.js";
import type { Db } from "./shared/database.js";
import {
  createErrorHandler,
  notFoundHandler,
} from "./shared/error-middleware.js";
import { createHealthRouter } from "./shared/health-route.js";

export interface AppServices {
  // The REST API gets the logging version of the patients service.
  patients: PatientsService;
  // Integration modules write their own log rows, so they get the raw service.
  patientsCore: PatientsService;
  observations: ObservationsService;
  logs: LogsService;
}

export function createApp(
  config: Config,
  db: Db,
  services: AppServices,
): Express {
  const app = express();

  // CORS is limited to the local frontend origin (docs/02, section 9).
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json());

  app.use("/api", createHealthRouter(db));
  app.use("/api/patients", createPatientsRouter(services.patients));
  app.use("/api/logs", createLogsRouter(services.logs));
  app.use(
    "/fhir",
    createFhirRouter(services.patientsCore, services.observations),
  );

  // Order matters: these two must come after every route.
  app.use(notFoundHandler);
  app.use(createErrorHandler(services.logs));

  return app;
}
