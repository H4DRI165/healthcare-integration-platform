import type { Express } from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import type { Config } from "../src/shared/config.js";
import type { Db } from "../src/shared/database.js";
import { createTestServices } from "./helpers/test-services.js";

const config: Config = {
  port: 3000,
  corsOrigin: "http://localhost:5173",
  databaseUrl: "postgresql://unused",
  dcmtkPath: null,
  uploadMaxMb: 50,
  storageDir: "storage",
  tmpDir: "tmp",
};
const okDb: Db = { query: () => Promise.resolve({}) };

const patient = {
  resourceType: "Patient",
  identifier: [{ value: "MRN0001" }],
  name: [{ family: "Tan", given: ["Mei"] }],
  gender: "female",
  birthDate: "1990-05-17",
};

const observation = {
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

function buildApp(): Express {
  return createApp(config, okDb, createTestServices());
}

// Every test starts with one patient, so Patient/1 exists.
async function appWithPatient(): Promise<Express> {
  const app = buildApp();
  const res = await request(app).post("/fhir/Patient").send(patient);
  expect(res.status).toBe(201);
  return app;
}

describe("POST /fhir/Observation", () => {
  it("creates an observation with 201, Location and a FHIR resource", async () => {
    const app = await appWithPatient();
    const res = await request(app).post("/fhir/Observation").send(observation);
    const body: unknown = res.body;
    expect(res.status).toBe(201);
    expect(res.headers.location).toBe("/fhir/Observation/1");
    expect(body).toMatchObject({
      resourceType: "Observation",
      id: "1",
      status: "final",
      subject: { reference: "Patient/1" },
      valueQuantity: { value: 68.5, unit: "kg" },
    });
  });

  it("returns a not-found OperationOutcome for an unknown patient", async () => {
    const app = buildApp();
    const res = await request(app).post("/fhir/Observation").send(observation);
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({
      resourceType: "OperationOutcome",
      issue: [{ code: "not-found" }],
    });
  });

  it("returns a validation OperationOutcome for invalid input", async () => {
    const app = await appWithPatient();
    const res = await request(app)
      .post("/fhir/Observation")
      .send({ ...observation, subject: { reference: "Patient/MRN0001" } });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      resourceType: "OperationOutcome",
      issue: [{ code: "invalid", expression: ["subject.reference"] }],
    });
  });
});

describe("GET /fhir/Observation/:id", () => {
  it("reads a stored observation", async () => {
    const app = await appWithPatient();
    await request(app).post("/fhir/Observation").send(observation);
    const res = await request(app).get("/fhir/Observation/1");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ resourceType: "Observation", id: "1" });
  });

  it("returns 404 for an unknown observation", async () => {
    const res = await request(buildApp()).get("/fhir/Observation/999");
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({
      resourceType: "OperationOutcome",
      issue: [{ code: "not-found" }],
    });
  });

  it("returns 400 for an invalid id", async () => {
    const res = await request(buildApp()).get("/fhir/Observation/abc");
    expect(res.status).toBe(400);
  });
});

describe("GET /fhir/Observation (search by patient)", () => {
  it("returns a searchset Bundle for the patient", async () => {
    const app = await appWithPatient();
    await request(app).post("/fhir/Observation").send(observation);
    await request(app)
      .post("/fhir/Observation")
      .send({ ...observation, valueQuantity: undefined, valueString: "note" });

    const res = await request(app)
      .get("/fhir/Observation")
      .query({ patient: "1" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      resourceType: "Bundle",
      type: "searchset",
      total: 2,
    });
  });

  it("returns an empty Bundle when the patient has none", async () => {
    const app = await appWithPatient();
    const res = await request(app)
      .get("/fhir/Observation")
      .query({ patient: "1" });
    expect(res.body).toMatchObject({ total: 0, entry: [] });
  });

  it("returns 404 for an unknown patient", async () => {
    const res = await request(buildApp())
      .get("/fhir/Observation")
      .query({ patient: "999" });
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({
      resourceType: "OperationOutcome",
      issue: [{ code: "not-found" }],
    });
  });

  it("requires the patient parameter", async () => {
    const res = await request(buildApp()).get("/fhir/Observation");
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      resourceType: "OperationOutcome",
      issue: [{ expression: ["patient"] }],
    });
  });

  it("rejects a repeated or invalid patient parameter", async () => {
    const repeated = await request(buildApp())
      .get("/fhir/Observation")
      .query({ patient: ["1", "2"] });
    expect(repeated.status).toBe(400);

    const invalid = await request(buildApp())
      .get("/fhir/Observation")
      .query({ patient: "abc" });
    expect(invalid.status).toBe(400);
  });
});
