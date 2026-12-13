import type { ErrorRequestHandler, RequestHandler } from "express";
import type { LogsService } from "../modules/logs/logs-service.js";
import { toOperationOutcome } from "../modules/fhir/operation-outcome.js";
import { AppError, NotFoundError, ValidationError } from "./errors.js";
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

// body-parser (json and text) throws this type when a body passes the limit.
function isBodyTooLarge(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    error.type === "entity.too.large"
  );
}

// FHIR routes report errors as an OperationOutcome, not the standard body
// (docs/02, section 6).
function isFhirRequest(path: string): boolean {
  return path === "/fhir" || path.startsWith("/fhir/");
}

// Mount after all routes: turns an unmatched request into a NotFoundError.
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Route not found: ${req.method} ${req.path}`));
};

// Mount last. Express recognizes an error handler by its four arguments.
export function createErrorHandler(logs: LogsService): ErrorRequestHandler {
  return async (error: unknown, req, res, next) => {
    // Headers already sent: Express must close the connection itself.
    if (res.headersSent) {
      next(error);
      return;
    }

    if (error instanceof AppError) {
      // Validation failures never reach the logging wrappers (FR-40).
      // record() never rejects, so awaiting it completes the log row before
      // the response is sent.
      if (isFhirRequest(req.path) && !error.logged) {
        await logs.record({
          source: "FHIR",
          action: "FHIR_REQUEST_REJECTED",
          status: "ERROR",
          patientId: null,
          message: `${req.method} ${req.path}: ${error.message}`,
          rawPayload: null,
        });
      }
      res
        .status(error.status)
        .json(
          isFhirRequest(req.path)
            ? toOperationOutcome(error)
            : toBody(error.code, error.message, error.details),
        );
      return;
    }

    if (isBodyTooLarge(error)) {
      const tooLarge = new AppError(
        "VALIDATION_ERROR",
        413,
        "Request body is too large",
      );
      res
        .status(413)
        .json(
          isFhirRequest(req.path)
            ? toOperationOutcome(tooLarge)
            : toBody(tooLarge.code, tooLarge.message, []),
        );
      return;
    }

    if (isBodyParseError(error)) {
      const invalidJson = new ValidationError("Request body is not valid JSON");
      if (isFhirRequest(req.path)) {
        await logs.record({
          source: "FHIR",
          action: "FHIR_REQUEST_REJECTED",
          status: "ERROR",
          patientId: null,
          message: `${req.method} ${req.path}: ${invalidJson.message}`,
          rawPayload: null,
        });
      }
      res
        .status(400)
        .json(
          isFhirRequest(req.path)
            ? toOperationOutcome(invalidJson)
            : toBody("VALIDATION_ERROR", invalidJson.message, []),
        );
      return;
    }

    // Unknown error: log everything to the console, write a short row to the
    // integration log, tell the client nothing internal. record() never
    // rejects, so awaiting it ensures the log row exists before responding.
    console.error("Unexpected error:", error);
    await logs.record({
      source: "API",
      action: "UNEXPECTED_ERROR",
      status: "ERROR",
      patientId: null,
      message: `Unexpected error on ${req.method} ${req.path}`,
      rawPayload: null,
    });
    const internal: AppError = new AppError(
      "INTERNAL_ERROR",
      500,
      "Internal server error",
    );
    res
      .status(500)
      .json(
        isFhirRequest(req.path)
          ? toOperationOutcome(internal)
          : toBody("INTERNAL_ERROR", internal.message, []),
      );
  };
}
