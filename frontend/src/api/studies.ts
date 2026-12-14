import { ApiError, isRecord, requestJson } from "./client";

export interface Study {
  id: number;
  studyInstanceUid: string;
  studyDate: string | null;
  modality: string | null;
  studyDescription: string | null;
}

function isTextOrNull(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isStudy(value: unknown): value is Study {
  return (
    isRecord(value) &&
    typeof value.id === "number" &&
    typeof value.studyInstanceUid === "string" &&
    isTextOrNull(value.studyDate) &&
    isTextOrNull(value.modality) &&
    isTextOrNull(value.studyDescription)
  );
}

export async function listPatientStudies(
  patientId: string,
  signal: AbortSignal,
): Promise<Study[]> {
  const query = new URLSearchParams({ patientId }).toString();
  const body = await requestJson(`/api/imaging-studies?${query}`, { signal });
  if (!Array.isArray(body) || !body.every(isStudy)) {
    throw new ApiError(200, "The study response was not recognized.");
  }
  return body;
}
