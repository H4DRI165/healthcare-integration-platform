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
  code: { coding: [{ system: "http://loinc.org", code: "29463-7" }] },
  subject: { reference: "Patient/1" },
  valueQuantity: { value: 68.5, unit: "kg" },
};

interface LogRow {
  action: string;
  status: string;
  patientId: number | null;
}

function isLogRow(value: unknown): value is LogRow {
  return (
    typeof value === "object" &&
    value !== null &&
    "action" in value &&
    typeof value.action === "string" &&
    "status" in value &&
    typeof value.status === "string" &&
    "patientId" in value &&
    (typeof value.patientId === "number" || value.patientId === null)
  );
}

function isLogRows(value: unknown): value is LogRow[] {
  return Array.isArray(value) && value.every(isLogRow);
}

function buildApp(): Express {
  return createApp(config, okDb, createTestServices());
}

async function fhirLogs(app: Express): Promise<LogRow[]> {
  const res = await request(app).get("/api/logs").query({ source: "FHIR" });
  expect(res.status).toBe(200);
  const body: unknown = res.body;
  if (!isLogRows(body)) {
    throw new Error("Expected an array of log rows");
  }
  return body;
}

describe("FHIR integration logging (FR-40)", () => {
  it("writes one SUCCESS row for every patient and observation operation", async () => {
    const app = buildApp();

    await request(app).post("/fhir/Patient").send(patient);
    await request(app).get("/fhir/Patient/1");
    await request(app)
      .put("/fhir/Patient/1")
      .send({ ...patient, name: [{ family: "Lim", given: ["Mei"] }] });
    await request(app).get("/fhir/Patient").query({ family: "Lim" });
    await request(app).post("/fhir/Observation").send(observation);
    await request(app).get("/fhir/Observation/1");
    await request(app).get("/fhir/Observation").query({ patient: "1" });

    const rows = await fhirLogs(app);
    expect(rows).toHaveLength(7);
    expect(rows.every((row) => row.status === "SUCCESS")).toBe(true);
    const actions = rows.map((row) => row.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        "FHIR_PATIENT_CREATE",
        "FHIR_PATIENT_READ",
        "FHIR_PATIENT_UPDATE",
        "FHIR_PATIENT_SEARCH",
        "FHIR_OBSERVATION_CREATE",
        "FHIR_OBSERVATION_READ",
        "FHIR_OBSERVATION_SEARCH",
      ]),
    );
  });

  it("links log rows to the patient where one exists", async () => {
    const app = buildApp();
    await request(app).post("/fhir/Patient").send(patient);
    await request(app).post("/fhir/Observation").send(observation);

    const rows = await fhirLogs(app);
    const created = rows.find((row) => row.action === "FHIR_PATIENT_CREATE");
    expect(created).toMatchObject({ patientId: 1 });
    const observationCreated = rows.find(
      (row) => row.action === "FHIR_OBSERVATION_CREATE",
    );
    expect(observationCreated).toMatchObject({ patientId: 1 });
  });

  it("writes an ERROR row for an expected failure", async () => {
    const app = buildApp();
    await request(app).post("/fhir/Patient").send(patient);
    const duplicate = await request(app).post("/fhir/Patient").send(patient);
    expect(duplicate.status).toBe(409);

    const rows = await fhirLogs(app);
    const failed = rows.find((row) => row.status === "ERROR");
    expect(failed).toMatchObject({
      action: "FHIR_PATIENT_CREATE",
      patientId: null,
    });
  });

  it("logs a missing-patient Observation create as an ERROR row", async () => {
    const app = buildApp();
    const res = await request(app).post("/fhir/Observation").send(observation);
    expect(res.status).toBe(404);

    const rows = await fhirLogs(app);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      action: "FHIR_OBSERVATION_CREATE",
      status: "ERROR",
      patientId: null,
    });
  });

  it("logs a request rejected by validation (FR-40)", async () => {
    const app = buildApp();
    const res = await request(app)
      .post("/fhir/Patient")
      .send({ ...patient, gender: "x" });
    expect(res.status).toBe(400);

    const rows = await fhirLogs(app);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      action: "FHIR_REQUEST_REJECTED",
      status: "ERROR",
      patientId: null,
    });
  });
});
