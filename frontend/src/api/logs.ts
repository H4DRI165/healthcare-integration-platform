import { ApiError, isRecord, requestJson } from "./client";

export interface LogEntry {
  id: number;
  source: string;
  action: string;
  status: string;
  patientId: number | null;
  message: string | null;
  rawPayload: string | null;
  createdAt: string;
}

// An empty value means no filter.
export interface LogFilter {
  source: string;
  status: string;
}

function isTextOrNull(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isLogEntry(value: unknown): value is LogEntry {
  return (
    isRecord(value) &&
    typeof value.id === "number" &&
    typeof value.source === "string" &&
    typeof value.action === "string" &&
    typeof value.status === "string" &&
    (value.patientId === null || typeof value.patientId === "number") &&
    isTextOrNull(value.message) &&
    isTextOrNull(value.rawPayload) &&
    typeof value.createdAt === "string"
  );
}

export async function listLogs(
  filter: LogFilter,
  signal: AbortSignal,
): Promise<LogEntry[]> {
  const query = new URLSearchParams({ ...filter }).toString();
  const body = await requestJson(`/api/logs?${query}`, { signal });
  if (!Array.isArray(body) || !body.every(isLogEntry)) {
    throw new ApiError(200, "The log response was not recognized.");
  }
  return body;
}
