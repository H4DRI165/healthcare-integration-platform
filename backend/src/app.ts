import cors from "cors";
import express from "express";
import type { Express } from "express";
import { createPatientsRouter } from "./modules/patients/patients-route.js";
import type { PatientsService } from "./modules/patients/patients-service.js";
import type { Config } from "./shared/config.js";
import type { Db } from "./shared/database.js";
import { errorHandler, notFoundHandler } from "./shared/error-middleware.js";
import { createHealthRouter } from "./shared/health-route.js";

export function createApp(
  config: Config,
  db: Db,
  patientsService: PatientsService,
): Express {
  const app = express();

  // CORS is limited to the local frontend origin (docs/02, section 9).
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json());

  app.use("/api", createHealthRouter(db));
  app.use("/api/patients", createPatientsRouter(patientsService));

  // Order matters: these two must come after every route.
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
