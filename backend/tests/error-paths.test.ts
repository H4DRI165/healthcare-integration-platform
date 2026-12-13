import request from "supertest";
import { describe, expect, it } from "vitest";
import { parseFhirObservation } from "../src/modules/fhir/observation-validator.js";
import { ValidationError } from "../src/shared/errors.js";
import { buildTestApp } from "./helpers/test-app.js";

const observation = {
  resourceType: "Observation",
  status: "final",
  code: { coding: [{ system: "http://loinc.org", code: "29463-7" }] },
  subject: { reference: "Patient/1" },
  valueQuantity: { value: 68.5, unit: "kg" },
};

const patient = {
  resourceType: "Patient",
  identifier: [{ value: "MRN0001" }],
  name: [{ family: "Tan", given: ["Mei"] }],
  gender: "female",
  birthDate: "1990-05-17",
};

const a04 = [
  "MSH|^~\\&|REG|HOSP|HIP|HOSP|20261212090000||ADT^A04|MSG00001|P|2.5",
  "PID|1||MRN0001^^^HOSP^MR||Tan^Mei||19900517|F",
].join("\r");

describe("effectiveDateTime", () => {
  it.each([
    "1",
    "2026",
    "2026-02-30",
    "2026-02-30T10:00:00Z",
    "2026-12-11T09:30:00",
    "2026-12-11T25:00:00Z",
  ])("rejects %s", (effectiveDateTime) => {
    expect(() =>
      parseFhirObservation({ ...observation, effectiveDateTime }),
    ).toThrow(ValidationError);
  });

  it.each([
    ["2026-12-11", "2026-12-11T00:00:00.000Z"],
    ["2026-12-11T09:30:00+08:00", "2026-12-11T01:30:00.000Z"],
  ])("accepts %s", (effectiveDateTime, expected) => {
    const input = parseFhirObservation({ ...observation, effectiveDateTime });
    expect(input.effectiveAt).toBe(expected);
  });
});

describe("content types", () => {
  it("accepts application/fhir+json", async () => {
    const res = await request(buildTestApp())
      .post("/fhir/Patient")
      .set("Content-Type", "application/fhir+json")
      .send(JSON.stringify(patient));

    expect(res.status).toBe(201);
  });

  it.each(["application/hl7-v2+er7", "x-application/hl7-v2+er7"])(
    "accepts %s",
    async (contentType) => {
      const res = await request(buildTestApp())
        .post("/api/hl7/messages")
        .set("Content-Type", contentType)
        .send(a04);

      expect(res.text).toContain("MSA|AA|MSG00001");
    },
  );
});
