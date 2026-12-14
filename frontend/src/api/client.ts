export interface FieldIssue {
  field: string;
  message: string;
}

export class ApiError extends Error {
  readonly status: number; // 0 when no response arrived
  readonly issues: FieldIssue[];

  constructor(status: number, message: string, issues: FieldIssue[] = []) {
    super(message);
    this.issues = issues;
    this.name = "ApiError";
    this.status = status;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Reads the standard body { error: { message } }, if the response has one.
function errorMessage(body: unknown, status: number): string {
  if (
    isRecord(body) &&
    isRecord(body.error) &&
    typeof body.error.message === "string"
  ) {
    return body.error.message;
  }
  return `The API answered with status ${String(status)}.`;
}

function isFieldIssue(value: unknown): value is FieldIssue {
  return (
    isRecord(value) &&
    typeof value.field === "string" &&
    typeof value.message === "string"
  );
}

// Validation errors list one { field, message } per problem.
function fieldIssues(body: unknown): FieldIssue[] {
  if (
    isRecord(body) &&
    isRecord(body.error) &&
    Array.isArray(body.error.details)
  ) {
    return body.error.details.filter(isFieldIssue);
  }
  return [];
}

// Returns the response only when the API reports success.
async function send(path: string, init?: RequestInit): Promise<Response> {
  const baseUrl = import.meta.env.VITE_API_URL;
  if (baseUrl === undefined || baseUrl === "") {
    throw new ApiError(0, "VITE_API_URL is not set. Create frontend/.env.");
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, init);
  } catch {
    throw new ApiError(
      0,
      `Cannot reach the API at ${baseUrl}. Check that it is running.`,
    );
  }

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    throw new ApiError(
      response.status,
      errorMessage(body, response.status),
      fieldIssues(body),
    );
  }
  return response;
}

export async function requestJson(
  path: string,
  init?: RequestInit,
): Promise<unknown> {
  const response = await send(path, init);
  const body: unknown = await response.json().catch(() => null);
  return body;
}

export async function requestText(
  path: string,
  init?: RequestInit,
): Promise<string> {
  const response = await send(path, init);
  return response.text();
}
