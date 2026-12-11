import { AppError } from "../../shared/errors.js";
import type { LogsService } from "../logs/logs-service.js";
import type { Observation, ObservationInput } from "./observation.js";
import type { ObservationsService } from "./observations-service.js";
import type { PatientInput, PatientSearch } from "../patients/patient.js";
import type { PatientsService } from "../patients/patients-service.js";

interface Outcome {
  patientId: number | null;
  message: string;
}

// Runs one FHIR operation and writes one log row with source FHIR (FR-40).
// Only expected failures (AppError) are logged here; unexpected errors pass
// through and the error middleware logs UNEXPECTED_ERROR, so nothing is logged
// twice. Same pattern as the REST API logging wrapper.
async function logged<T>(
  logs: LogsService,
  action: string,
  rawPayload: string | null,
  call: () => Promise<T>,
  onSuccess: (result: T) => Outcome,
): Promise<T> {
  let result: T;
  try {
    result = await call();
  } catch (error) {
    if (error instanceof AppError) {
      await logs.record({
        source: "FHIR",
        action,
        status: "ERROR",
        patientId: null,
        message: error.message,
        rawPayload,
      });
    }
    throw error;
  }
  const outcome = onSuccess(result);
  await logs.record({
    source: "FHIR",
    action,
    status: "SUCCESS",
    patientId: outcome.patientId,
    message: outcome.message,
    rawPayload,
  });
  return result;
}

function searchMessage(filter: PatientSearch): string {
  const parts: string[] = [];
  if (filter.family !== undefined) {
    parts.push(`family="${filter.family}"`);
  }
  if (filter.identifier !== undefined) {
    parts.push(`identifier="${filter.identifier}"`);
  }
  return parts.length === 0
    ? "FHIR Patient search without filters"
    : `FHIR Patient search ${parts.join(" ")}`;
}

// Wraps the raw patients service for the /fhir routes only.
export function withFhirPatientLogging(
  inner: PatientsService,
  logs: LogsService,
): PatientsService {
  return {
    list: () => inner.list(),
    findByMrn: (mrn) => inner.findByMrn(mrn),
    search: (filter) =>
      logged(
        logs,
        "FHIR_PATIENT_SEARCH",
        null,
        () => inner.search(filter),
        (patients) => ({
          patientId: null,
          message: `${searchMessage(filter)} returned ${String(patients.length)}`,
        }),
      ),

    getById: (id) =>
      logged(
        logs,
        "FHIR_PATIENT_READ",
        null,
        () => inner.getById(id),
        (patient) => ({
          patientId: patient.id,
          message: `FHIR Patient ${String(patient.id)} read`,
        }),
      ),

    create: (input: PatientInput) =>
      logged(
        logs,
        "FHIR_PATIENT_CREATE",
        JSON.stringify(input),
        () => inner.create(input),
        (patient) => ({
          patientId: patient.id,
          message: `FHIR Patient ${String(patient.id)} created`,
        }),
      ),

    update: (id, input) =>
      logged(
        logs,
        "FHIR_PATIENT_UPDATE",
        JSON.stringify(input),
        () => inner.update(id, input),
        (patient) => ({
          patientId: patient.id,
          message: `FHIR Patient ${String(patient.id)} updated`,
        }),
      ),

    delete: (id) =>
      logged(
        logs,
        "FHIR_PATIENT_DELETE",
        null,
        () => inner.delete(id),
        () => ({
          patientId: null,
          message: `FHIR Patient ${String(id)} deleted`,
        }),
      ),
  };
}

// Wraps the raw observations service for the /fhir routes only.
export function withFhirObservationLogging(
  inner: ObservationsService,
  logs: LogsService,
): ObservationsService {
  return {
    create: (input: ObservationInput) =>
      logged(
        logs,
        "FHIR_OBSERVATION_CREATE",
        JSON.stringify(input),
        () => inner.create(input),
        (observation) => ({
          patientId: observation.patientId,
          message: `FHIR Observation ${String(observation.id)} created`,
        }),
      ),

    getById: (id) =>
      logged(
        logs,
        "FHIR_OBSERVATION_READ",
        null,
        () => inner.getById(id),
        (observation: Observation) => ({
          patientId: observation.patientId,
          message: `FHIR Observation ${String(observation.id)} read`,
        }),
      ),

    listByPatient: (patientId) =>
      logged(
        logs,
        "FHIR_OBSERVATION_SEARCH",
        null,
        () => inner.listByPatient(patientId),
        (observations) => ({
          patientId,
          message: `FHIR Observation search for Patient ${String(patientId)} returned ${String(observations.length)}`,
        }),
      ),
  };
}
