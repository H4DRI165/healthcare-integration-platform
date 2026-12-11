import type { FhirCodeableConcept, FhirReference } from "./fhir-types.js";
import type { Observation } from "./observation.js";

export interface FhirQuantity {
  value: number;
  unit: string;
}

export interface FhirObservation {
  resourceType: "Observation";
  id?: string;
  status: string;
  code: FhirCodeableConcept;
  subject: FhirReference;
  effectiveDateTime?: string;
  valueQuantity?: FhirQuantity;
  valueString?: string;
}

// Turns a stored observation into the FHIR Observation resource that the
// /fhir routes return. Exactly one value field is present (docs/03, 3.2).
export function toFhirObservation(observation: Observation): FhirObservation {
  const coding =
    observation.display === null
      ? {
          system: observation.codeSystem,
          code: observation.code,
        }
      : {
          system: observation.codeSystem,
          code: observation.code,
          display: observation.display,
        };

  const resource: FhirObservation = {
    resourceType: "Observation",
    id: String(observation.id),
    status: observation.status,
    code: { coding: [coding] },
    subject: { reference: `Patient/${String(observation.patientId)}` },
  };

  if (observation.effectiveAt !== null) {
    resource.effectiveDateTime = observation.effectiveAt;
  }
  if (observation.valueNumber !== null && observation.valueUnit !== null) {
    resource.valueQuantity = {
      value: observation.valueNumber,
      unit: observation.valueUnit,
    };
  } else if (observation.valueText !== null) {
    resource.valueString = observation.valueText;
  }

  return resource;
}
