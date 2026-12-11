import { AppError } from "../../shared/errors.js";
import type { LogsService } from "../logs/logs-service.js";
import type { PatientInput } from "./patient.js";
import type { PatientsService } from "./patients-service.js";

interface Outcome {
  patientId: number | null;
  message: string;
}

// Runs one operation and writes one log row. Only expected failures
// (AppError) are logged here. Unexpected errors pass through untouched, and
// the error middleware logs them, so nothing is logged twice.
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
      // patientId stays null: the id may not exist, and the log table has a
      // foreign key to patients.
      await logs.record({
        source: "API",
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
    source: "API",
    action,
    status: "SUCCESS",
    patientId: outcome.patientId,
    message: outcome.message,
    rawPayload,
  });
  return result;
}

function payloadOf(input: PatientInput): string {
  return JSON.stringify(input);
}

// Used by the REST API only. The FHIR and HL7 modules call the raw service
// and write their own log rows with their own source.
export function withLogging(
  inner: PatientsService,
  logs: LogsService,
): PatientsService {
  return {
    list: () => inner.list(),
    search: (filter) => inner.search(filter),
    getById: (id) => inner.getById(id),
    findByMrn: (mrn) => inner.findByMrn(mrn),

    create: (input) =>
      logged(
        logs,
        "PATIENT_CREATE",
        payloadOf(input),
        () => inner.create(input),
        (patient) => ({
          patientId: patient.id,
          message: `Patient ${String(patient.id)} created`,
        }),
      ),

    update: (id, input) =>
      logged(
        logs,
        "PATIENT_UPDATE",
        payloadOf(input),
        () => inner.update(id, input),
        (patient) => ({
          patientId: patient.id,
          message: `Patient ${String(id)} updated`,
        }),
      ),

    delete: (id) =>
      logged(
        logs,
        "PATIENT_DELETE",
        null,
        () => inner.delete(id),
        // The patient row is gone, so a foreign key cannot point at it.
        () => ({ patientId: null, message: `Patient ${String(id)} deleted` }),
      ),
  };
}
