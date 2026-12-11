import type { AppError, ErrorCode } from "../../shared/errors.js";

// Narrow subset of the FHIR OperationOutcome resource (ADR-004).
export type IssueCode =
  "invalid" | "not-found" | "conflict" | "exception" | "processing";

export interface OperationOutcomeIssue {
  severity: "error";
  code: IssueCode;
  diagnostics?: string;
  expression?: string[];
}

export interface OperationOutcome {
  resourceType: "OperationOutcome";
  issue: OperationOutcomeIssue[];
}

const ISSUE_CODES: Record<ErrorCode, IssueCode> = {
  VALIDATION_ERROR: "invalid",
  NOT_FOUND: "not-found",
  CONFLICT: "conflict",
  UNPROCESSABLE_ENTITY: "processing",
  INTERNAL_ERROR: "exception",
};

// ValidationError details are { field, message } objects (docs/03, section 2).
function isFieldIssue(
  value: unknown,
): value is { field: string; message: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "field" in value &&
    typeof value.field === "string" &&
    "message" in value &&
    typeof value.message === "string"
  );
}

// One issue per validation detail, so the client sees every problem at once.
// Other errors have no details and produce a single issue.
export function toOperationOutcome(error: AppError): OperationOutcome {
  const code = ISSUE_CODES[error.code];
  const issues = error.details.filter(isFieldIssue);
  if (issues.length === 0) {
    return {
      resourceType: "OperationOutcome",
      issue: [{ severity: "error", code, diagnostics: error.message }],
    };
  }
  return {
    resourceType: "OperationOutcome",
    issue: issues.map((detail) => ({
      severity: "error",
      code,
      diagnostics: detail.message,
      expression: [detail.field],
    })),
  };
}
