import { ValidationError } from "../../shared/errors.js";
import { GENDERS } from "./patient.js";
import type { Gender, PatientInput } from "./patient.js";

interface FieldIssue {
  field: string;
  message: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isGender(value: unknown): value is Gender {
  return GENDERS.some((gender) => gender === value);
}

// True only for a real calendar date written as YYYY-MM-DD.
// Shared with the FHIR validator, which accepts the same format.
export function isRealDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return false;
  }
  const date = new Date(`${text}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.getUTCFullYear() >= 1 &&
    date.toISOString().slice(0, 10) === text
  );
}

function readText(
  body: Record<string, unknown>,
  field: string,
  issues: FieldIssue[],
): string | undefined {
  const value = body[field];
  if (typeof value === "string" && value.trim() !== "") {
    return value.trim();
  }
  issues.push({ field, message: `${field} must be a non-empty string` });
  return undefined;
}

// Turns an untrusted request body into a PatientInput or throws
// ValidationError listing every problem found.
export function parsePatientInput(body: unknown): PatientInput {
  if (!isRecord(body)) {
    throw new ValidationError("Request body must be a JSON object");
  }

  const issues: FieldIssue[] = [];
  const mrn = readText(body, "mrn", issues);
  const familyName = readText(body, "familyName", issues);
  const givenName = readText(body, "givenName", issues);

  let birthDate: string | undefined;
  const birthDateText = readText(body, "birthDate", issues);
  if (birthDateText !== undefined) {
    if (isRealDate(birthDateText)) {
      birthDate = birthDateText;
    } else {
      issues.push({
        field: "birthDate",
        message: "birthDate must be a real date in YYYY-MM-DD format",
      });
    }
  }

  let gender: Gender | undefined;
  const genderValue = body.gender;
  if (isGender(genderValue)) {
    gender = genderValue;
  } else {
    issues.push({
      field: "gender",
      message: `gender must be one of ${GENDERS.join(", ")}`,
    });
  }

  if (
    issues.length > 0 ||
    mrn === undefined ||
    familyName === undefined ||
    givenName === undefined ||
    birthDate === undefined ||
    gender === undefined
  ) {
    throw new ValidationError("Patient data is not valid", issues);
  }
  return { mrn, familyName, givenName, birthDate, gender };
}
