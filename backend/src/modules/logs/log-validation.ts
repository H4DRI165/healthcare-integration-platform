import { ValidationError } from "../../shared/errors.js";
import { LOG_SOURCES, LOG_STATUSES } from "./log.js";
import type { LogFilter, LogSource, LogStatus } from "./log.js";

export const DEFAULT_LIMIT = 100;
export const MAX_LIMIT = 500;

interface FieldIssue {
  field: string;
  message: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isLogSource(value: string): value is LogSource {
  return LOG_SOURCES.some((source) => source === value);
}

function isLogStatus(value: string): value is LogStatus {
  return LOG_STATUSES.some((status) => status === value);
}

// Returns the value of a query parameter, or undefined when it is absent or
// empty (the API table shows "?source=&status=", so empty means no filter).
function readOptional(
  params: Record<string, unknown>,
  field: string,
  issues: FieldIssue[],
): string | undefined {
  const value = params[field];
  if (value === undefined || value === "") {
    return undefined;
  }
  if (typeof value === "string") {
    return value;
  }
  issues.push({ field, message: `${field} must be a single value` });
  return undefined;
}

// Turns untrusted query parameters into a LogFilter or throws
// ValidationError listing every problem found.
export function parseLogFilter(query: unknown): LogFilter {
  const params: Record<string, unknown> = isRecord(query) ? query : {};
  const issues: FieldIssue[] = [];

  let source: LogSource | undefined;
  const sourceText = readOptional(params, "source", issues);
  if (sourceText !== undefined) {
    const upper = sourceText.toUpperCase();
    if (isLogSource(upper)) {
      source = upper;
    } else {
      issues.push({
        field: "source",
        message: `source must be one of ${LOG_SOURCES.join(", ")}`,
      });
    }
  }

  let status: LogStatus | undefined;
  const statusText = readOptional(params, "status", issues);
  if (statusText !== undefined) {
    const upper = statusText.toUpperCase();
    if (isLogStatus(upper)) {
      status = upper;
    } else {
      issues.push({
        field: "status",
        message: `status must be one of ${LOG_STATUSES.join(", ")}`,
      });
    }
  }

  let limit = DEFAULT_LIMIT;
  const limitText = readOptional(params, "limit", issues);
  if (limitText !== undefined) {
    const number = Number(limitText);
    if (/^\d+$/.test(limitText) && number >= 1 && number <= MAX_LIMIT) {
      limit = number;
    } else {
      issues.push({
        field: "limit",
        message: `limit must be an integer from 1 to ${String(MAX_LIMIT)}`,
      });
    }
  }

  if (issues.length > 0) {
    throw new ValidationError("Log filter is not valid", issues);
  }
  return { source, status, limit };
}
