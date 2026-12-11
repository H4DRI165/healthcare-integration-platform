import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { toFhirObservation } from "../src/modules/fhir/fhir-observation.js";
import type { Observation } from "../src/modules/fhir/observation.js";
import { parseFhirObservation } from "../src/modules/fhir/observation-validator.js";
import { ValidationError } from "../src/shared/errors.js";

const quantity = {
  resourceType: "Observation",
  status: "final",
  code: {
    coding: [
      { system: "http://loinc.org", code: "29463-7", display: "Body weight" },
    ],
  },
  subject: { reference: "Patient/1" },
  effectiveDateTime: "2026-12-11T09:30:00Z",
  valueQuantity: { value: 68.5, unit: "kg" },
};

function detailsOf(error: unknown): unknown[] {
  if (error instanceof ValidationError) {
    return error.details;
  }
  throw new Error("Expected a ValidationError");
}

async function sample(name: string): Promise<unknown> {
  const path = fileURLToPath(
    new URL(`../../samples/fhir/${name}`, import.meta.url),
  );
  return JSON.parse(await readFile(path, "utf8"));
}

describe("parseFhirObservation", () => {
  it("accepts the quantity and text sample files", async () => {
    const quantityInput = parseFhirObservation(
      await sample("observation.json"),
    );
    expect(quantityInput).toEqual({
      patientId: 1,
      status: "final",
      code: "29463-7",
      codeSystem: "http://loinc.org",
      display: "Body weight",
      valueNumber: 68.5,
      valueUnit: "kg",
      valueText: null,
      effectiveAt: "2026-12-11T09:30:00.000Z",
    });

    const textInput = parseFhirObservation(
      await sample("observation-text.json"),
    );
    expect(textInput).toMatchObject({
      valueNumber: null,
      valueUnit: null,
      valueText: "Patient reports feeling well.",
    });
  });

  it("rejects a body that is not an object", () => {
    expect(() => parseFhirObservation(null)).toThrow(ValidationError);
    expect(() => parseFhirObservation([])).toThrow(ValidationError);
  });

  it("rejects a wrong resourceType and a missing status", () => {
    try {
      parseFhirObservation({
        ...quantity,
        resourceType: "Patient",
        status: "",
      });
      throw new Error("Expected validation to fail");
    } catch (error) {
      const details = detailsOf(error);
      expect(details).toContainEqual({
        field: "resourceType",
        message: 'resourceType must be "Observation"',
      });
      expect(details).toContainEqual({
        field: "status",
        message: "status must be a non-empty string",
      });
    }
  });

  it("rejects code without system or code", () => {
    expect(() =>
      parseFhirObservation({
        ...quantity,
        code: { coding: [{ code: "29463-7" }] },
      }),
    ).toThrow(ValidationError);
    expect(() =>
      parseFhirObservation({
        ...quantity,
        code: { coding: [{ system: "http://loinc.org" }] },
      }),
    ).toThrow(ValidationError);
  });

  it("rejects a subject that is not Patient/{positive id}", () => {
    for (const reference of [
      "Patient/MRN0001",
      "patient/1",
      "Patient/0",
      "Patient/1/",
      "",
    ]) {
      expect(() =>
        parseFhirObservation({ ...quantity, subject: { reference } }),
      ).toThrow(ValidationError);
    }
  });

  it("requires exactly one value", () => {
    expect(() =>
      parseFhirObservation({
        resourceType: "Observation",
        status: "final",
        code: quantity.code,
        subject: quantity.subject,
      }),
    ).toThrow(ValidationError);

    expect(() =>
      parseFhirObservation({
        ...quantity,
        valueString: "also text",
      }),
    ).toThrow(ValidationError);
  });

  it("rejects an incomplete valueQuantity", () => {
    expect(() =>
      parseFhirObservation({
        ...quantity,
        valueQuantity: { value: "68.5", unit: "kg" },
      }),
    ).toThrow(ValidationError);
    expect(() =>
      parseFhirObservation({
        ...quantity,
        valueQuantity: { value: 68.5 },
      }),
    ).toThrow(ValidationError);
  });

  it("rejects an invalid effectiveDateTime", () => {
    expect(() =>
      parseFhirObservation({ ...quantity, effectiveDateTime: "yesterday" }),
    ).toThrow(ValidationError);
  });

  it("treats effectiveDateTime as optional", () => {
    const input = parseFhirObservation({
      ...quantity,
      effectiveDateTime: undefined,
    });
    expect(input.effectiveAt).toBeNull();
  });
});

describe("toFhirObservation", () => {
  it("maps a stored observation to a resource the validator accepts", () => {
    const stored: Observation = {
      id: 9,
      patientId: 1,
      status: "final",
      code: "29463-7",
      codeSystem: "http://loinc.org",
      display: "Body weight",
      valueNumber: 68.5,
      valueUnit: "kg",
      valueText: null,
      effectiveAt: "2026-12-11T09:30:00.000Z",
      createdAt: "2026-12-11T10:00:00.000Z",
    };
    const resource = toFhirObservation(stored);
    expect(resource).toEqual({
      resourceType: "Observation",
      id: "9",
      status: "final",
      code: {
        coding: [
          {
            system: "http://loinc.org",
            code: "29463-7",
            display: "Body weight",
          },
        ],
      },
      subject: { reference: "Patient/1" },
      effectiveDateTime: "2026-12-11T09:30:00.000Z",
      valueQuantity: { value: 68.5, unit: "kg" },
    });
    expect(parseFhirObservation(resource)).toEqual({
      patientId: stored.patientId,
      status: stored.status,
      code: stored.code,
      codeSystem: stored.codeSystem,
      display: stored.display,
      valueNumber: stored.valueNumber,
      valueUnit: stored.valueUnit,
      valueText: stored.valueText,
      effectiveAt: stored.effectiveAt,
    });
  });

  it("maps a text observation and omits an empty display", () => {
    const stored: Observation = {
      id: 10,
      patientId: 2,
      status: "final",
      code: "48767-8",
      codeSystem: "http://loinc.org",
      display: null,
      valueNumber: null,
      valueUnit: null,
      valueText: "Patient reports feeling well.",
      effectiveAt: null,
      createdAt: "2026-12-11T10:00:00.000Z",
    };
    const resource = toFhirObservation(stored);
    expect(resource.code).toEqual({
      coding: [{ system: "http://loinc.org", code: "48767-8" }],
    });
    expect(resource.valueString).toBe("Patient reports feeling well.");
    expect(resource).not.toHaveProperty("effectiveDateTime");
    expect(resource).not.toHaveProperty("valueQuantity");
  });
});
