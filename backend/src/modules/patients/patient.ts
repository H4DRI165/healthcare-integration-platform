export const GENDERS = ["male", "female", "other", "unknown"] as const;

export type Gender = (typeof GENDERS)[number];

// The five editable fields. HL7 and FHIR converters also build this shape.
export interface PatientInput {
  mrn: string;
  familyName: string;
  givenName: string;
  birthDate: string; // YYYY-MM-DD
  gender: Gender;
}

export interface Patient extends PatientInput {
  id: number;
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}

// FHIR Patient search inputs (docs/03, section 2). Missing fields mean no
// filter on that field.
export interface PatientSearch {
  family?: string;
  identifier?: string;
}
