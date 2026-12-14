import { ApiError, isRecord, requestJson } from "./client";

// The five editable fields, as typed in the form. The API validates them.
export interface PatientValues {
  mrn: string;
  familyName: string;
  givenName: string;
  birthDate: string;
  gender: string;
}

export interface Patient extends PatientValues {
  id: number;
}

function isPatient(value: unknown): value is Patient {
  return (
    isRecord(value) &&
    typeof value.id === "number" &&
    typeof value.mrn === "string" &&
    typeof value.familyName === "string" &&
    typeof value.givenName === "string" &&
    typeof value.birthDate === "string" &&
    typeof value.gender === "string"
  );
}

function unexpected(): ApiError {
  return new ApiError(200, "The patient response was not recognized.");
}

export async function listPatients(signal: AbortSignal): Promise<Patient[]> {
  const body = await requestJson("/api/patients", { signal });
  if (!Array.isArray(body) || !body.every(isPatient)) {
    throw unexpected();
  }
  return body;
}

export async function getPatient(
  id: string,
  signal: AbortSignal,
): Promise<Patient> {
  const path = `/api/patients/${encodeURIComponent(id)}`;
  const body = await requestJson(path, { signal });
  if (!isPatient(body)) {
    throw unexpected();
  }
  return body;
}

// Creates when id is undefined, otherwise replaces that patient.
export async function savePatient(
  id: string | undefined,
  values: PatientValues,
): Promise<void> {
  const path =
    id === undefined
      ? "/api/patients"
      : `/api/patients/${encodeURIComponent(id)}`;
  await requestJson(path, {
    method: id === undefined ? "POST" : "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(values),
  });
}
