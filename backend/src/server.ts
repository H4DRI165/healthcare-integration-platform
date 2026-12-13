import "dotenv/config";
import { createApp } from "./app.js";
import {
  createDcmtkRunner,
  dcm2jsonMaxBufferBytes,
} from "./modules/dicom/dcmtk-runner.js";
import { createImagingStudiesRepository } from "./modules/dicom/imaging-studies-repository.js";
import { createImagingStudiesService } from "./modules/dicom/imaging-studies-service.js";
import {
  withFhirObservationLogging,
  withFhirPatientLogging,
} from "./modules/fhir/logged-fhir-services.js";
import { createObservationsRepository } from "./modules/fhir/observations-repository.js";
import { createObservationsService } from "./modules/fhir/observations-service.js";
import { createLogsRepository } from "./modules/logs/logs-repository.js";
import { createLogsService } from "./modules/logs/logs-service.js";
import { withLogging } from "./modules/patients/logged-patients-service.js";
import { createPatientsRepository } from "./modules/patients/patients-repository.js";
import { createPatientsService } from "./modules/patients/patients-service.js";
import { loadConfig } from "./shared/config.js";
import { createPool } from "./shared/database.js";

const config = loadConfig();
const pool = createPool(config.databaseUrl);

const logs = createLogsService(createLogsRepository(pool));
const patientsService = createPatientsService(createPatientsRepository(pool));
const observationsService = createObservationsService(
  patientsService,
  createObservationsRepository(pool),
);
const app = createApp(config, pool, {
  patients: withLogging(patientsService, logs),
  patientsFhir: withFhirPatientLogging(patientsService, logs),
  patientsRaw: patientsService,
  observations: withFhirObservationLogging(observationsService, logs),
  studies: createImagingStudiesService(
    patientsService,
    createImagingStudiesRepository(pool),
  ),
  dcmtk: createDcmtkRunner({
    dcmtkPath: config.dcmtkPath,
    maxBufferBytes: dcm2jsonMaxBufferBytes(config.uploadMaxMb),
  }),
  logs,
});

// No auth (ADR-010): listen on loopback only, never on the network.
const HOST = "127.0.0.1";
app.listen(config.port, HOST, () => {
  console.log(`API listening on http://${HOST}:${String(config.port)}`);
});
