import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { toFhirPatient } from "../src/modules/fhir/fhir-patient.js";
import { parseFhirPatient } from "../src/modules/fhir/patient-validator.js";
import type { Patient } from "../src/modules/patients/patient.js";
import { ValidationError } from "../src/shared/errors.js";

const valid = {
  resourceType: "Patient",
  identifier: [{ system: "http://hospital.example.org/mrn", value: "MRN0001" }],
  name: [{ family: "Tan", given: ["Mei"] }],
  gender: "female",
  birthDate: "1990-05-17",
};

function detailsOf(error: unknown): unknown[] {
  if (error instanceof ValidationError) {
    return error.details;
  }
  throw new Error("Expected a ValidationError");
}

describe("parseFhirPatient", () => {
  it("accepts the sample Patient file", async () => {
    const path = fileURLToPath(
      new URL("../../samples/fhir/patient.json", import.meta.url),
    );
    const sample: unknown = JSON.parse(await readFile(path, "utf8"));
    expect(parseFhirPatient(sample)).toEqual({
      mrn: "MRN0001",
      familyName: "Tan",
      givenName: "Mei",
      birthDate: "1990-05-17",
      gender: "female",
    });
  });

  it("uses the first usable identifier and name", () => {
    const input = parseFhirPatient({
      ...valid,
      identifier: [{ system: "x" }, { value: "MRN0002" }, { value: "MRN0003" }],
      name: [{ family: "OnlyFamily" }, { family: "Lim", given: ["", "Wei"] }],
    });
    expect(input.mrn).toBe("MRN0002");
    expect(input.familyName).toBe("Lim");
    expect(input.givenName).toBe("Wei");
  });

  it("rejects a body that is not an object", () => {
    expect(() => parseFhirPatient(null)).toThrow(ValidationError);
    expect(() => parseFhirPatient("Patient")).toThrow(ValidationError);
    expect(() => parseFhirPatient([])).toThrow(ValidationError);
  });

  it("rejects a wrong resourceType", () => {
    try {
      parseFhirPatient({ ...valid, resourceType: "Observation" });
      throw new Error("Expected validation to fail");
    } catch (error) {
      expect(detailsOf(error)).toContainEqual({
        field: "resourceType",
        message: 'resourceType must be "Patient"',
      });
    }
  });

  it("rejects missing identifiers and empty values", () => {
    expect(() => parseFhirPatient({ ...valid, identifier: [] })).toThrow(
      ValidationError,
    );
    expect(() =>
      parseFhirPatient({ ...valid, identifier: [{ system: "x" }] }),
    ).toThrow(ValidationError);
  });

  it("rejects a name without both family and given", () => {
    expect(() =>
      parseFhirPatient({ ...valid, name: [{ family: "Tan" }] }),
    ).toThrow(ValidationError);
    expect(() =>
      parseFhirPatient({ ...valid, name: [{ given: ["Mei"] }] }),
    ).toThrow(ValidationError);
  });

  it("rejects an unknown gender", () => {
    expect(() => parseFhirPatient({ ...valid, gender: "x" })).toThrow(
      ValidationError,
    );
  });

  it("rejects a missing or impossible birthDate", () => {
    expect(() => parseFhirPatient({ ...valid, birthDate: undefined })).toThrow(
      ValidationError,
    );
    expect(() =>
      parseFhirPatient({ ...valid, birthDate: "2026-02-30" }),
    ).toThrow(ValidationError);
  });

  it("reports every problem in one error", () => {
    try {
      parseFhirPatient({ resourceType: "Patient" });
      throw new Error("Expected validation to fail");
    } catch (error) {
      const details = detailsOf(error);
      expect(details).toHaveLength(4);
      expect(details).toContainEqual({
        field: "identifier",
        message: "identifier must contain at least one value",
      });
    }
  });
});

describe("toFhirPatient", () => {
  it("maps a patient to a FHIR resource that the validator accepts", () => {
    const patient: Patient = {
      id: 7,
      mrn: "MRN0001",
      familyName: "Tan",
      givenName: "Mei",
      birthDate: "1990-05-17",
      gender: "female",
      createdAt: "2026-12-11T00:00:00.000Z",
      updatedAt: "2026-12-11T00:00:00.000Z",
    };
    const resource = toFhirPatient(patient);
    expect(resource).toEqual({
      resourceType: "Patient",
      id: "7",
      identifier: [
        { system: "http://hospital.example.org/mrn", value: "MRN0001" },
      ],
      name: [{ family: "Tan", given: ["Mei"] }],
      gender: "female",
      birthDate: "1990-05-17",
    });
    expect(parseFhirPatient(resource)).toEqual({
      mrn: patient.mrn,
      familyName: patient.familyName,
      givenName: patient.givenName,
      birthDate: patient.birthDate,
      gender: patient.gender,
    });
  });
});
