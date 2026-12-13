import type { ErrorRequestHandler, RequestHandler } from "express";
import type { LogEntryInput } from "../modules/logs/log.js";
import type { LogsService } from "../modules/logs/logs-service.js";
import { toOperationOutcome } from "../modules/fhir/operation-outcome.js";
import { AppError, NotFoundError } from "./errors.js";
import type { ErrorCode } from "./errors.js";
import {
  CHARACTER_NOT_IN_REPERTOIRE,
  UNTRANSLATABLE_CHARACTER,
  hasPgCode,
} from "./pg-errors.js";

// Standard JSON error body (docs/03, section 2).
export interface ErrorBody {
  error: { code: ErrorCode; message: string; details: unknown[] };
}

type RejectionRow = Pick<LogEntryInput, "source" | "action">;

function toBody(
  code: ErrorCode,
  message: string,
  details: unknown[],
): ErrorBody {
  return { error: { code, message, details } };
}

// Express and its body parsers put a 4xx `status` on errors caused by the
// request (bad JSON, too large, unknown charset, broken URL encoding).
function toRequestError(error: unknown): AppError | null {
  if (typeof error !== "object" || error === null || !("status" in error)) {
    return null;
  }
  const { status } = error;
  if (typeof status !== "number" || status < 400 || status > 499) {
    return null;
  }
  const type = "type" in error ? error.type : undefined;
  let message = "Request could not be read";
  if (type === "entity.parse.failed") {
    message = "Request body is not valid JSON";
  } else if (type === "entity.too.large") {
    message = "Request body is too large";
  }
  return new AppError("VALIDATION_ERROR", status, message);
}

// PostgreSQL text and jsonb cannot hold a NUL character, so it is bad input.
function toStorageError(error: unknown): AppError | null {
  if (
    !hasPgCode(error, CHARACTER_NOT_IN_REPERTOIRE) &&
    !hasPgCode(error, UNTRANSLATABLE_CHARACTER)
  ) {
    return null;
  }
  return new AppError(
    "VALIDATION_ERROR",
    400,
    "Input contains a character that cannot be stored",
  );
}

// Express matches routes without case sensitivity, so these checks must too.
// FHIR routes report errors as an OperationOutcome, not the standard body
// (docs/02, section 6).
function isFhirRequest(path: string): boolean {
  const route = path.toLowerCase();
  return route === "/fhir" || route.startsWith("/fhir/");
}

// The log row for a rejected FHIR, HL7 v2 or DICOM request (FR-40), or null
// when the path is not an integration operation.
function rejectionRow(method: string, path: string): RejectionRow | null {
  if (isFhirRequest(path)) {
    return { source: "FHIR", action: "FHIR_REQUEST_REJECTED" };
  }
  if (method !== "POST") {
    return null;
  }
  const route = path.toLowerCase().replace(/\/$/, "");
  if (route === "/api/hl7/messages") {
    return { source: "HL7V2", action: "HL7_REQUEST_REJECTED" };
  }
  if (route === "/api/dicom/upload") {
    return { source: "DICOM", action: "STUDY_UPLOAD" };
  }
  return null;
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

    const known =
      error instanceof AppError
        ? error
        : (toRequestError(error) ?? toStorageError(error));
    if (known !== null) {
      // Rejected requests may never reach a route that logs them.
      // record() never rejects, so the row exists before the response.
      const row = rejectionRow(req.method, req.path);
      if (row !== null && !known.logged) {
        await logs.record({
          ...row,
          status: "ERROR",
          patientId: null,
          message: `${req.method} ${req.path}: ${known.message}`,
          rawPayload: null,
        });
      }
      res
        .status(known.status)
        .json(
          isFhirRequest(req.path)
            ? toOperationOutcome(known)
            : toBody(known.code, known.message, known.details),
        );
      return;
    }

    // Unknown error: log everything to the console, write a short row to the
    // integration log, tell the client nothing internal.
    console.error("Unexpected error:", error);
    await logs.record({
      source: "API",
      action: "UNEXPECTED_ERROR",
      status: "ERROR",
      patientId: null,
      message: `Unexpected error on ${req.method} ${req.path}`,
      rawPayload: null,
    });
    const internal = new AppError(
      "INTERNAL_ERROR",
      500,
      "Internal server error",
    );
    res
      .status(500)
      .json(
        isFhirRequest(req.path)
          ? toOperationOutcome(internal)
          : toBody(internal.code, internal.message, []),
      );
  };
}
