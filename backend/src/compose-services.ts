import type { AppServices } from "./app.js";
import type { DcmtkRunner } from "./modules/dicom/dcmtk-runner.js";
import { createImagingStudiesRepository } from "./modules/dicom/imaging-studies-repository.js";
import type { ImagingStudiesRepository } from "./modules/dicom/imaging-studies-repository.js";
import { createImagingStudiesService } from "./modules/dicom/imaging-studies-service.js";
import {
  withFhirObservationLogging,
  withFhirPatientLogging,
} from "./modules/fhir/logged-fhir-services.js";
import { createObservationsRepository } from "./modules/fhir/observations-repository.js";
import type { ObservationsRepository } from "./modules/fhir/observations-repository.js";
import { createObservationsService } from "./modules/fhir/observations-service.js";
import { createLogsRepository } from "./modules/logs/logs-repository.js";
import type { LogsRepository } from "./modules/logs/logs-repository.js";
import { createLogsService } from "./modules/logs/logs-service.js";
import { withLogging } from "./modules/patients/logged-patients-service.js";
import { createPatientsRepository } from "./modules/patients/patients-repository.js";
import type { PatientsRepository } from "./modules/patients/patients-repository.js";
import { createPatientsService } from "./modules/patients/patients-service.js";
import type { Pool } from "./shared/database.js";

export interface ServiceAdapters {
  patients: PatientsRepository;
  observations: ObservationsRepository;
  studies: ImagingStudiesRepository;
  logs: LogsRepository;
  dcmtk: DcmtkRunner;
}

// One place wires services and logging wrappers so server.ts, integration
// tests and in-memory route tests cannot drift apart.
export function createAppServices(adapters: ServiceAdapters): AppServices {
  const logs = createLogsService(adapters.logs);
  const patients = createPatientsService(adapters.patients);
  const observations = createObservationsService(
    patients,
    adapters.observations,
  );
  return {
    patients: withLogging(patients, logs),
    patientsFhir: withFhirPatientLogging(patients, logs),
    patientsRaw: patients,
        observations: withFhirObservationLogging(observations, logs),
    observationsRaw: observations,
    studies: createImagingStudiesService(patients, adapters.studies),
    dcmtk: adapters.dcmtk,
    logs,
  };
}

export function createPostgresAdapters(
  pool: Pool,
  dcmtk: DcmtkRunner,
): ServiceAdapters {
  return {
    patients: createPatientsRepository(pool),
    observations: createObservationsRepository(pool),
    studies: createImagingStudiesRepository(pool),
    logs: createLogsRepository(pool),
    dcmtk,
  };
}
