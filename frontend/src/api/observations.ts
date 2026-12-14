import { ApiError, isRecord, requestJson } from "./client";

export interface Observation {
  id: number;
  code: string;
  display: string | null;
  valueNumber: number | null;
  valueUnit: string | null;
  valueText: string | null;
  effectiveAt: string | null;
}

function isTextOrNull(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isObservation(value: unknown): value is Observation {
  return (
    isRecord(value) &&
    typeof value.id === "number" &&
    typeof value.code === "string" &&
    isTextOrNull(value.display) &&
    (value.valueNumber === null || typeof value.valueNumber === "number") &&
    isTextOrNull(value.valueUnit) &&
    isTextOrNull(value.valueText) &&
    isTextOrNull(value.effectiveAt)
  );
}

export async function listObservations(
  patientId: string,
  signal: AbortSignal,
): Promise<Observation[]> {
  const path = `/api/patients/${encodeURIComponent(patientId)}/observations`;
  const body = await requestJson(path, { signal });
  if (!Array.isArray(body) || !body.every(isObservation)) {
    throw new ApiError(200, "The observation response was not recognized.");
  }
  return body;
}
