import { ValidationError } from "./errors.js";

const MAX_INT4 = 2147483647;

// The id column is a 4-byte integer. A larger number would make Postgres fail
// with a 500, so reject it here with a clear 400. Used for any resource id
// and for id-valued query parameters (field names the parameter).
export function parseId(raw: unknown, field = "id"): number {
  if (typeof raw === "string" && /^\d+$/.test(raw)) {
    const id = Number(raw);
    if (id >= 1 && id <= MAX_INT4) {
      return id;
    }
  }
  throw new ValidationError(`${field} must be a positive integer`, [
    { field, message: `${field} must be a positive integer` },
  ]);
}
