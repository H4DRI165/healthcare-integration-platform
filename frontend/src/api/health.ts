import { ApiError, isRecord, requestJson } from "./client";

export async function checkHealth(signal: AbortSignal): Promise<void> {
  const body = await requestJson("/api/health", { signal });
  if (!isRecord(body) || body.status !== "ok") {
    throw new ApiError(200, "The health response was not recognized.");
  }
}
