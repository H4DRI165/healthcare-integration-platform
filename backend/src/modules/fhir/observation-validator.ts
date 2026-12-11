import { ValidationError } from "../../shared/errors.js";
import type { ObservationInput } from "./observation.js";

interface FieldIssue {
  field: string;
  message: string;
}

const MAX_INT4 = 2147483647;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readText(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim() !== "") {
    return value.trim();
  }
  return undefined;
}

// The first coding must carry both system and code (docs/03, section 3.2).
function readCoding(
  code: unknown,
): { system: string; code: string; display: string | null } | undefined {
  if (!isRecord(code) || !Array.isArray(code.coding)) {
    return undefined;
  }
  const first: unknown = code.coding[0];
  if (!isRecord(first)) {
    return undefined;
  }
  const system = readText(first.system);
  const value = readText(first.code);
  if (system === undefined || value === undefined) {
    return undefined;
  }
  return { system, code: value, display: readText(first.display) ?? null };
}

// subject.reference must be Patient/{numeric id}. The patient itself is
// checked for existence by the route, which has the service.
function readPatientId(subject: unknown): number | undefined {
  if (!isRecord(subject)) {
    return undefined;
  }
  const reference = readText(subject.reference);
  if (reference === undefined) {
    return undefined;
  }
  const match = /^Patient\/(\d+)$/.exec(reference);
  const idText = match?.[1];
  if (idText === undefined) {
    return undefined;
  }
  const id = Number(idText);
  if (id >= 1 && id <= MAX_INT4) {
    return id;
  }
  return undefined;
}

// Checks the deliberately simple rules in docs/03, section 3.2, and turns an
// untrusted FHIR Observation into an ObservationInput. Every problem is
// collected so the OperationOutcome can list them all.
export function parseFhirObservation(body: unknown): ObservationInput {
  if (!isRecord(body)) {
    throw new ValidationError("FHIR Observation must be a JSON object");
  }

  const issues: FieldIssue[] = [];

  if (body.resourceType !== "Observation") {
    issues.push({
      field: "resourceType",
      message: 'resourceType must be "Observation"',
    });
  }

  const status = readText(body.status);
  if (status === undefined) {
    issues.push({
      field: "status",
      message: "status must be a non-empty string",
    });
  }

  const coding = readCoding(body.code);
  if (coding === undefined) {
    issues.push({
      field: "code.coding[0]",
      message: "code.coding[0] must have system and code",
    });
  }

  const patientId = readPatientId(body.subject);
  if (patientId === undefined) {
    issues.push({
      field: "subject.reference",
      message: "subject.reference must be Patient/{id} with a positive id",
    });
  }

  let valueNumber: number | null = null;
  let valueUnit: string | null = null;
  let valueText: string | null = null;

  const quantity = body.valueQuantity;
  const textValue = readText(body.valueString);
  if (isRecord(quantity)) {
    const rawValue = quantity.value;
    if (typeof rawValue === "number" && Number.isFinite(rawValue)) {
      valueNumber = rawValue;
    } else {
      issues.push({
        field: "valueQuantity.value",
        message: "valueQuantity.value must be a number",
      });
    }
    const unit = readText(quantity.unit);
    if (unit === undefined) {
      issues.push({
        field: "valueQuantity.unit",
        message: "valueQuantity.unit must be a non-empty string",
      });
    } else {
      valueUnit = unit;
    }
    if (textValue !== undefined) {
      issues.push({
        field: "valueString",
        message: "give either valueQuantity or valueString, not both",
      });
    }
  } else if (textValue !== undefined) {
    valueText = textValue;
  } else {
    issues.push({
      field: "value",
      message: "either valueQuantity or valueString is required",
    });
  }

  let effectiveAt: string | null = null;
  if (body.effectiveDateTime !== undefined) {
    const effectiveText = readText(body.effectiveDateTime);
    const parsed =
      effectiveText === undefined ? NaN : Date.parse(effectiveText);
    if (Number.isNaN(parsed)) {
      issues.push({
        field: "effectiveDateTime",
        message: "effectiveDateTime must be a valid ISO 8601 date-time",
      });
    } else {
      effectiveAt = new Date(parsed).toISOString();
    }
  }

  if (
    issues.length > 0 ||
    status === undefined ||
    coding === undefined ||
    patientId === undefined
  ) {
    throw new ValidationError("FHIR Observation is not valid", issues);
  }

  return {
    patientId,
    status,
    code: coding.code,
    codeSystem: coding.system,
    display: coding.display,
    valueNumber,
    valueUnit,
    valueText,
    effectiveAt,
  };
}
