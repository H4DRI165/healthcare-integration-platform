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

const valid = {
  mrn: "MRN0001",
  familyName: "Tan",
  givenName: "Mei",
  birthDate: "1990-05-17",
  gender: "female",
};

// Fresh app and empty in-memory stores for every test.
function buildApp(): Express {
  return createApp(config, okDb, createTestServices());
}

describe("GET /api/logs", () => {
  it("returns an empty list when nothing happened", async () => {
    const res = await request(buildApp()).get("/api/logs");
    const body: unknown = res.body;
    expect(res.status).toBe(200);
    expect(body).toEqual([]);
  });

  it("logs a successful create with the patient id", async () => {
    const app = buildApp();
    await request(app).post("/api/patients").send(valid);
    const res = await request(app).get("/api/logs");
    const body: unknown = res.body;
    expect(body).toMatchObject([
      {
        source: "API",
        action: "PATIENT_CREATE",
        status: "SUCCESS",
        patientId: 1,
        message: "Patient 1 created",
      },
    ]);
  });

  it("logs a duplicate MRN as an error without a patient id", async () => {
    const app = buildApp();
    await request(app).post("/api/patients").send(valid);
    await request(app).post("/api/patients").send(valid);
    const res = await request(app).get("/api/logs").query({ status: "ERROR" });
    const body: unknown = res.body;
    expect(body).toMatchObject([
      {
        action: "PATIENT_CREATE",
        status: "ERROR",
        patientId: null,
        message: "MRN already exists",
      },
    ]);
  });

  it("logs update, update of an unknown id and delete", async () => {
    const app = buildApp();
    await request(app).post("/api/patients").send(valid);
    await request(app)
      .put("/api/patients/1")
      .send({ ...valid, givenName: "Li" });
    await request(app).put("/api/patients/999").send(valid);
    await request(app).delete("/api/patients/1");
    const res = await request(app).get("/api/logs");
    const body: unknown = res.body;
    expect(body).toMatchObject([
      { action: "PATIENT_DELETE", status: "SUCCESS", patientId: null },
      { action: "PATIENT_UPDATE", status: "ERROR", patientId: null },
      { action: "PATIENT_UPDATE", status: "SUCCESS", patientId: 1 },
      { action: "PATIENT_CREATE", status: "SUCCESS", patientId: 1 },
    ]);
  });

  it("does not log reads or input validation failures", async () => {
    const app = buildApp();
    await request(app).get("/api/patients");
    await request(app).get("/api/patients/999");
    await request(app)
      .post("/api/patients")
      .send({ ...valid, gender: "x" });
    const res = await request(app).get("/api/logs");
    const body: unknown = res.body;
    expect(body).toEqual([]);
  });

  it("returns newest first", async () => {
    const app = buildApp();
    await request(app).post("/api/patients").send(valid);
    await request(app)
      .post("/api/patients")
      .send({ ...valid, mrn: "MRN0002" });
    const res = await request(app).get("/api/logs");
    const body: unknown = res.body;
    expect(body).toMatchObject([
      { message: "Patient 2 created" },
      { message: "Patient 1 created" },
    ]);
  });

  it("filters by source and status", async () => {
    const app = buildApp();
    await request(app).post("/api/patients").send(valid);

    const api = await request(app).get("/api/logs").query({ source: "api" });
    const apiBody: unknown = api.body;
    expect(apiBody).toHaveLength(1);

    const fhir = await request(app).get("/api/logs").query({ source: "FHIR" });
    const fhirBody: unknown = fhir.body;
    expect(fhirBody).toEqual([]);

    const errors = await request(app)
      .get("/api/logs")
      .query({ status: "ERROR" });
    const errorsBody: unknown = errors.body;
    expect(errorsBody).toEqual([]);
  });

  it("applies the limit", async () => {
    const app = buildApp();
    await request(app).post("/api/patients").send(valid);
    await request(app)
      .post("/api/patients")
      .send({ ...valid, mrn: "MRN0002" });
    const res = await request(app).get("/api/logs").query({ limit: "1" });
    const body: unknown = res.body;
    expect(body).toMatchObject([{ message: "Patient 2 created" }]);
  });

  it("returns 400 for an invalid filter", async () => {
    const res = await request(buildApp())
      .get("/api/logs")
      .query({ status: "bad" });
    const body: unknown = res.body;
    expect(res.status).toBe(400);
    expect(body).toMatchObject({
      error: { code: "VALIDATION_ERROR", details: [{ field: "status" }] },
    });
  });
});
