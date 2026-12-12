import { AppError } from "../../shared/errors.js";
import type { LogSource } from "./log.js";
import type { LogsService } from "./logs-service.js";

export interface Outcome {
  patientId: number | null;
  message: string;
}

// Runs one operation and writes one log row. Only expected failures
// (AppError) are logged here. Unexpected errors pass through untouched, and
// the error middleware logs them, so nothing is logged twice.
export async function loggedCall<T>(
  logs: LogsService,
  source: LogSource,
  action: string,
  rawPayload: string | null,
  call: () => Promise<T>,
  onSuccess: (result: T) => Outcome,
): Promise<T> {
  let result: T;
  try {
    result = await call();
  } catch (error) {
    if (error instanceof AppError) {
      // patientId stays null: the id may not exist, and the log table has a
      // foreign key to patients.
      await logs.record({
        source,
        action,
        status: "ERROR",
        patientId: null,
        message: error.message,
        rawPayload,
      });
      // Tells the error middleware a row exists already.
      error.logged = true;
    }
    throw error;
  }
  const outcome = onSuccess(result);
  await logs.record({
    source,
    action,
    status: "SUCCESS",
    patientId: outcome.patientId,
    message: outcome.message,
    rawPayload,
  });
  return result;
}
