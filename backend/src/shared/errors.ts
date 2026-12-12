export type ErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT"
  | "UNPROCESSABLE_ENTITY"
  | "INTERNAL_ERROR";

// Base class for errors the application expects and can describe to a client.
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details: unknown[];
  // Set by a logging wrapper once a log row exists, so the error middleware
  // does not write a second row for the same failure.
  logged = false;

  constructor(
    code: ErrorCode,
    status: number,
    message: string,
    details: unknown[] = [],
  ) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details: unknown[] = []) {
    super("VALIDATION_ERROR", 400, message, details);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super("NOT_FOUND", 404, message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super("CONFLICT", 409, message);
  }
}

// The request is well formed but its content cannot be processed, for example
// a file that DCMTK cannot read as DICOM (FR-34).
export class UnprocessableError extends AppError {
  constructor(message: string, details: unknown[] = []) {
    super("UNPROCESSABLE_ENTITY", 422, message, details);
  }
}
