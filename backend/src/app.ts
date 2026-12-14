import cors from "cors";
import express from "express";
import type { Express } from "express";
import {
  createDicomUploadRouter,
  createImagingStudiesRouter,
} from "./modules/dicom/dicom-route.js";
import type { DcmtkRunner } from "./modules/dicom/dcmtk-runner.js";
import type { ImagingStudiesService } from "./modules/dicom/imaging-studies-service.js";
import { createLogsRouter } from "./modules/logs/logs-route.js";
import type { LogsService } from "./modules/logs/logs-service.js";
import { createFhirRouter } from "./modules/fhir/fhir-route.js";
import { createPatientObservationsRouter } from "./modules/fhir/patient-observations-route.js";
import type { ObservationsService } from "./modules/fhir/observations-service.js";
import { createHl7Router } from "./modules/hl7v2/hl7-route.js";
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
  // FHIR routes get the FHIR logging wrapper.
  patientsFhir: PatientsService;
  // The HL7 module also logs itself and must not reuse the FHIR wrapper.
  patientsRaw: PatientsService;
    observations: ObservationsService;
  // Unlogged, for dashboard reads.
  observationsRaw: ObservationsService;
  studies: ImagingStudiesService;
  dcmtk: DcmtkRunner;
  logs: LogsService;
}

export function createApp(
  config: Config,
  db: Db,
  services: AppServices,
): Express {
  const app = express();
  // Do not advertise the framework.
  app.disable("x-powered-by");

  // CORS is limited to the local frontend origin (docs/02, section 9).
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json());
  // FHIR clients send their own JSON content type.
  app.use("/fhir", express.json({ type: "application/fhir+json" }));

  app.use("/api", createHealthRouter(db));
    app.use("/api/patients", createPatientsRouter(services.patients));
  app.use(
    "/api/patients",
    createPatientObservationsRouter(services.observationsRaw),
  );
  app.use("/api/logs", createLogsRouter(services.logs));
  app.use(
    "/api/hl7",
    createHl7Router({ patients: services.patientsRaw, logs: services.logs }),
  );
  app.use(
    "/api/dicom",
    createDicomUploadRouter({
      dcmtk: services.dcmtk,
      studies: services.studies,
      logs: services.logs,
      config,
    }),
  );
  app.use("/api/imaging-studies", createImagingStudiesRouter(services.studies));
  app.use(
    "/fhir",
    createFhirRouter(services.patientsFhir, services.observations),
  );

  // Order matters: these two must come after every route.
  app.use(notFoundHandler);
  app.use(createErrorHandler(services.logs));

  return app;
}
