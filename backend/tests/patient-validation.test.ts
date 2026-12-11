import { describe, expect, it } from "vitest";
import { parsePatientInput } from "../src/modules/patients/patient-validation.js";
import { ValidationError } from "../src/shared/errors.js";

const valid = {
  mrn: "MRN0001",
  familyName: "Tan",
  givenName: "Mei",
  birthDate: "1990-05-17",
  gender: "female",
};

// Returns the issue list from a ValidationError, or [] when input is valid.
function issuesFor(body: unknown): unknown[] {
  try {
    parsePatientInput(body);
  } catch (error) {
    if (error instanceof ValidationError) {
      return error.details;
    }
    throw error;
  }
  return [];
}

describe("parsePatientInput", () => {
  it("returns the five fields for valid input", () => {
    expect(parsePatientInput(valid)).toEqual(valid);
  });

  it("trims text fields and ignores unknown fields", () => {
    const result = parsePatientInput({
      ...valid,
      mrn: "  MRN0001 ",
      id: 99,
      extra: "x",
    });
    expect(result).toEqual(valid);
  });

  it("rejects a body that is not an object", () => {
    expect(() => parsePatientInput(undefined)).toThrow(ValidationError);
    expect(() => parsePatientInput("text")).toThrow(ValidationError);
    expect(() => parsePatientInput([valid])).toThrow(ValidationError);
  });

  it("reports every missing field", () => {
    expect(issuesFor({})).toHaveLength(5);
  });

  it("rejects blank and non-string text fields", () => {
    expect(issuesFor({ ...valid, mrn: "   " })).toMatchObject([
      { field: "mrn" },
    ]);
    expect(issuesFor({ ...valid, familyName: 5 })).toMatchObject([
      { field: "familyName" },
    ]);
  });

  it("rejects dates that are not real calendar dates", () => {
    for (const birthDate of ["2026-02-30", "12/05/1990", "1990-5-17", "x"]) {
      expect(issuesFor({ ...valid, birthDate })).toMatchObject([
        { field: "birthDate" },
      ]);
    }
  });

  it("rejects a gender outside the allowed values", () => {
    expect(issuesFor({ ...valid, gender: "M" })).toMatchObject([
      { field: "gender" },
    ]);
  });

  it("accepts every allowed gender", () => {
    for (const gender of ["male", "female", "other", "unknown"]) {
      expect(parsePatientInput({ ...valid, gender }).gender).toBe(gender);
    }
  });
});
