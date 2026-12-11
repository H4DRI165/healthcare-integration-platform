import type { ErrorRequestHandler, RequestHandler } from "express";
import type { LogsService } from "../modules/logs/logs-service.js";
import { AppError, NotFoundError } from "./errors.js";
import type { ErrorCode } from "./errors.js";

// Standard JSON error body (docs/03, section 2).
export interface ErrorBody {
  error: { code: ErrorCode; message: string; details: unknown[] };
}

function toBody(
  code: ErrorCode,
  message: string,
  details: unknown[],
): ErrorBody {
  return { error: { code, message, details } };
}

// express.json() throws a SyntaxError with this type for malformed JSON.
function isBodyParseError(error: unknown): boolean {
  return (
    error instanceof SyntaxError &&
    "type" in error &&
    error.type === "entity.parse.failed"
  );
}

// Mount after all routes: turns an unmatched request into a NotFoundError.
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Route not found: ${req.method} ${req.path}`));
};

// Mount last. Express recognizes an error handler by its four arguments.
export function createErrorHandler(logs: LogsService): ErrorRequestHandler {
  return (error: unknown, req, res, next) => {
    // Headers already sent: Express must close the connection itself.
    if (res.headersSent) {
      next(error);
      return;
    }

    if (error instanceof AppError) {
      res
        .status(error.status)
        .json(toBody(error.code, error.message, error.details));
      return;
    }

    if (isBodyParseError(error)) {
      res
        .status(400)
        .json(toBody("VALIDATION_ERROR", "Request body is not valid JSON", []));
      return;
    }

    // Unknown error: log everything to the console, write a short row to the
    // integration log, tell the client nothing internal. record() never
    // rejects, so it is safe not to wait for it.
    console.error("Unexpected error:", error);
    void logs.record({
      source: "API",
      action: "UNEXPECTED_ERROR",
      status: "ERROR",
      patientId: null,
      message: `Unexpected error on ${req.method} ${req.path}`,
      rawPayload: null,
    });
    res.status(500).json(toBody("INTERNAL_ERROR", "Internal server error", []));
  };
}
