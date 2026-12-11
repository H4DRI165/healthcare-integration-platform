import { ValidationError } from "./errors.js";

const MAX_INT4 = 2147483647;

// The id column is a 4-byte integer. A larger number would make Postgres fail
// with a 500, so reject it here with a clear 400. Used by /api and /fhir.
export function parsePatientId(raw: unknown): number {
  if (typeof raw === "string" && /^\d+$/.test(raw)) {
    const id = Number(raw);
    if (id >= 1 && id <= MAX_INT4) {
      return id;
    }
  }
  throw new ValidationError("Patient id must be a positive integer", [
    { field: "id", message: "id must be a positive integer" },
  ]);
}
