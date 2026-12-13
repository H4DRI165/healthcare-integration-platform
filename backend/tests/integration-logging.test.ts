import request from "supertest";
import { describe, expect, it } from "vitest";
import { buildTestApp } from "./helpers/test-app.js";

interface Rejection {
  name: string;
  path: string;
  contentType: string;
  body: string;
  status: number;
  source: string;
  action: string;
}

const hl7 = {
  path: "/api/hl7/messages",
  source: "HL7V2",
  action: "HL7_REQUEST_REJECTED",
};
const dicom = {
  path: "/api/dicom/upload",
  source: "DICOM",
  action: "STUDY_UPLOAD",
};
const fhir = {
  path: "/fhir/Patient",
  source: "FHIR",
  action: "FHIR_REQUEST_REJECTED",
};

// Larger than the 100 kB default limit of the Express body parsers.
const big = "x".repeat(200_000);

const cases: Rejection[] = [
  {
    ...hl7,
    name: "HL7 malformed JSON",
    contentType: "application/json",
    body: "{bad",
    status: 400,
  },
  {
    ...hl7,
    name: "HL7 oversized body",
    contentType: "text/plain",
    body: big,
    status: 413,
  },
  {
    ...hl7,
    name: "HL7 unknown charset",
    contentType: "text/plain; charset=bogus",
    body: "x",
    status: 415,
  },
  {
    ...dicom,
    name: "DICOM malformed JSON",
    contentType: "application/json",
    body: "{bad",
    status: 400,
  },
  {
    ...fhir,
    name: "FHIR oversized body",
    contentType: "application/json",
    body: JSON.stringify({ a: big }),
    status: 413,
  },
  {
    ...fhir,
    name: "FHIR unknown charset",
    contentType: "application/json; charset=bogus",
    body: "{}",
    status: 415,
  },
  {
    ...fhir,
    path: "/FHIR/Patient",
    name: "FHIR path in capitals",
    contentType: "application/json",
    body: "{bad",
    status: 400,
  },
];

describe("logging of rejected requests (FR-40)", () => {
  it.each<Rejection>(cases)(
    "$name writes one ERROR row",
    async ({ path, contentType, body, status, source, action }) => {
      const app = buildTestApp();

      const res = await request(app)
        .post(path)
        .set("Content-Type", contentType)
        .send(body);
      const logs = await request(app).get("/api/logs");

      expect(res.status).toBe(status);
      expect(logs.body).toHaveLength(1);
      expect(logs.body).toMatchObject([
        { source, action, status: "ERROR", patientId: null },
      ]);
    },
  );

  it("does not log a rejected REST patient request", async () => {
    const app = buildTestApp();

    const res = await request(app)
      .post("/api/patients")
      .set("Content-Type", "application/json")
      .send("{bad");
    const logs = await request(app).get("/api/logs");

    expect(res.status).toBe(400);
    expect(logs.body).toEqual([]);
  });
});
