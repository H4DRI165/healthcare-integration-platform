import type { Gender, Patient } from "../patients/patient.js";
import type { FhirHumanName, FhirIdentifier } from "./fhir-types.js";

// FHIR JSON handled with plain interfaces, no library (ADR-004). These types
// cover only the fields this project reads or writes, not the full resource.
export const MRN_SYSTEM = "http://hospital.example.org/mrn";

export interface FhirPatient {
  resourceType: "Patient";
  id?: string;
  identifier: FhirIdentifier[];
  name: FhirHumanName[];
  gender: Gender;
  birthDate: string;
}

// Turns the internal patient shape into the FHIR Patient resource that the
// /fhir routes return. The database id becomes the resource id (docs/03, 3.2).
export function toFhirPatient(patient: Patient): FhirPatient {
  return {
    resourceType: "Patient",
    id: String(patient.id),
    identifier: [{ system: MRN_SYSTEM, value: patient.mrn }],
    name: [{ family: patient.familyName, given: [patient.givenName] }],
    gender: patient.gender,
    birthDate: patient.birthDate,
  };
}
