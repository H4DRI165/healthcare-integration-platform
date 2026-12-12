import { loggedCall } from "../logs/logged-call.js";
import type { Outcome } from "../logs/logged-call.js";
import type { LogsService } from "../logs/logs-service.js";
import type { PatientInput } from "./patient.js";
import type { PatientsService } from "./patients-service.js";

function logged<T>(
  logs: LogsService,
  action: string,
  rawPayload: string | null,
  call: () => Promise<T>,
  onSuccess: (result: T) => Outcome,
): Promise<T> {
  return loggedCall(logs, "API", action, rawPayload, call, onSuccess);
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
