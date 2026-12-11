import { GENDERS } from "../patients/patient.js";
import type { Gender, PatientInput } from "../patients/patient.js";
import { isRealDate } from "../patients/patient-validation.js";
import { ValidationError } from "../../shared/errors.js";

interface FieldIssue {
  field: string;
  message: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readText(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim() !== "") {
    return value.trim();
  }
  return undefined;
}

// First identifier with a non-empty value; that value is the MRN.
function readMrn(identifiers: unknown): string | undefined {
  if (!Array.isArray(identifiers)) {
    return undefined;
  }
  for (const item of identifiers) {
    if (isRecord(item)) {
      const value = readText(item.value);
      if (value !== undefined) {
        return value;
      }
    }
  }
  return undefined;
}

function readFirstGiven(value: unknown): string | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  for (const item of value) {
    const given = readText(item);
    if (given !== undefined) {
      return given;
    }
  }
  return undefined;
}

// First name entry that has both a family and at least one given component.
function readName(
  names: unknown,
): { familyName: string; givenName: string } | undefined {
  if (!Array.isArray(names)) {
    return undefined;
  }
  for (const item of names) {
    if (isRecord(item)) {
      const familyName = readText(item.family);
      const givenName = readFirstGiven(item.given);
      if (familyName !== undefined && givenName !== undefined) {
        return { familyName, givenName };
      }
    }
  }
  return undefined;
}

function readGender(value: unknown): Gender | undefined {
  for (const gender of GENDERS) {
    if (gender === value) {
      return gender;
    }
  }
  return undefined;
}

// Checks the deliberately simple rules in docs/03, section 3.2, and turns an
// untrusted FHIR Patient resource into a PatientInput. Every problem is
// collected so the OperationOutcome can list them all.
export function parseFhirPatient(body: unknown): PatientInput {
  if (!isRecord(body)) {
    throw new ValidationError("FHIR Patient must be a JSON object");
  }

  const issues: FieldIssue[] = [];

  if (body.resourceType !== "Patient") {
    issues.push({
      field: "resourceType",
      message: 'resourceType must be "Patient"',
    });
  }

  const mrn = readMrn(body.identifier);
  if (mrn === undefined) {
    issues.push({
      field: "identifier",
      message: "identifier must contain at least one value",
    });
  }

  const name = readName(body.name);
  if (name === undefined) {
    issues.push({
      field: "name",
      message: "name must contain family and at least one given value",
    });
  }

  const gender = readGender(body.gender);
  if (gender === undefined) {
    issues.push({
      field: "gender",
      message: `gender must be one of ${GENDERS.join(", ")}`,
    });
  }

  const birthDateText = readText(body.birthDate);
  let birthDate: string | undefined;
  if (birthDateText === undefined) {
    issues.push({
      field: "birthDate",
      message: "birthDate must be a non-empty string",
    });
  } else if (!isRealDate(birthDateText)) {
    issues.push({
      field: "birthDate",
      message: "birthDate must be a real date in YYYY-MM-DD format",
    });
  } else {
    birthDate = birthDateText;
  }

  if (
    issues.length > 0 ||
    mrn === undefined ||
    name === undefined ||
    gender === undefined ||
    birthDate === undefined
  ) {
    throw new ValidationError("FHIR Patient is not valid", issues);
  }

  return {
    mrn,
    familyName: name.familyName,
    givenName: name.givenName,
    birthDate,
    gender,
  };
}
