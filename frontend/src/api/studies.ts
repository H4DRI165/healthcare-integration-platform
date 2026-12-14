import { ApiError, isRecord, requestJson } from "./client";

export interface Study {
  id: number;
  patientId: number | null;
  dicomPatientId: string | null;
  studyInstanceUid: string;
  studyDate: string | null;
  modality: string | null;
  studyDescription: string | null;
  metadata: Record<string, unknown>;
}

function isTextOrNull(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isStudy(value: unknown): value is Study {
  return (
    isRecord(value) &&
    typeof value.id === "number" &&
    (value.patientId === null || typeof value.patientId === "number") &&
    isTextOrNull(value.dicomPatientId) &&
    typeof value.studyInstanceUid === "string" &&
    isTextOrNull(value.studyDate) &&
    isTextOrNull(value.modality) &&
    isTextOrNull(value.studyDescription) &&
    isRecord(value.metadata)
  );
}

function unexpected(): ApiError {
  return new ApiError(200, "The study response was not recognized.");
}

async function fetchStudies(
  path: string,
  signal: AbortSignal,
): Promise<Study[]> {
  const body = await requestJson(path, { signal });
  if (!Array.isArray(body) || !body.every(isStudy)) {
    throw unexpected();
  }
  return body;
}

export function listStudies(signal: AbortSignal): Promise<Study[]> {
  return fetchStudies("/api/imaging-studies", signal);
}

export function listPatientStudies(
  patientId: string,
  signal: AbortSignal,
): Promise<Study[]> {
  const query = new URLSearchParams({ patientId }).toString();
  return fetchStudies(`/api/imaging-studies?${query}`, signal);
}

export async function uploadStudy(file: File): Promise<Study> {
  const data = new FormData();
  data.append("file", file);
  // No Content-Type header: the browser adds the multipart boundary.
  const body = await requestJson("/api/dicom/upload", {
    method: "POST",
    body: data,
  });
  if (!isStudy(body)) {
    throw unexpected();
  }
  return body;
}
