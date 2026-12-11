// FHIR JSON handled with plain interfaces, no library (ADR-004). Only the
// fields this project reads or writes are covered.

export interface FhirCoding {
  system: string;
  code: string;
  display?: string;
}

export interface FhirCodeableConcept {
  coding: FhirCoding[];
  text?: string;
}

export interface FhirReference {
  reference: string;
}

export interface FhirIdentifier {
  system?: string;
  value: string;
}

export interface FhirHumanName {
  family?: string;
  given?: string[];
}

// Search results come back as a searchset Bundle (FR-13, FR-15).
export interface FhirBundle<T> {
  resourceType: "Bundle";
  type: "searchset";
  total: number;
  entry: { resource: T }[];
}

export function toSearchBundle<T>(resources: T[]): FhirBundle<T> {
  return {
    resourceType: "Bundle",
    type: "searchset",
    total: resources.length,
    entry: resources.map((resource) => ({ resource })),
  };
}
