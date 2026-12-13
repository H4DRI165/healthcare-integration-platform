import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import {
  createDcmtkRunner,
  dcm2jsonMaxBufferBytes,
} from "../../src/modules/dicom/dcmtk-runner.js";
import { createImagingStudiesRepository } from "../../src/modules/dicom/imaging-studies-repository.js";
import { createImagingStudiesService } from "../../src/modules/dicom/imaging-studies-service.js";
import {
  withFhirObservationLogging,
  withFhirPatientLogging,
} from "../../src/modules/fhir/logged-fhir-services.js";
import { createObservationsRepository } from "../../src/modules/fhir/observations-repository.js";
import { createObservationsService } from "../../src/modules/fhir/observations-service.js";
import { createLogsRepository } from "../../src/modules/logs/logs-repository.js";
import { createLogsService } from "../../src/modules/logs/logs-service.js";
import { withLogging } from "../../src/modules/patients/logged-patients-service.js";
import { createPatientsRepository } from "../../src/modules/patients/patients-repository.js";
import { createPatientsService } from "../../src/modules/patients/patients-service.js";
import { testConfig as config } from "../helpers/test-config.js";
import { createTestPool, resetTables } from "../helpers/test-db.js";

const pool = createTestPool();

const valid = {
  mrn: "MRN0001",
  familyName: "Tan",
  givenName: "Mei",
  birthDate: "1990-05-17",
  gender: "female",
};

// Same wiring as server.ts, with the real repositories and the test pool.
function buildApp(): Express {
  const logs = createLogsService(createLogsRepository(pool));
  const core = createPatientsService(createPatientsRepository(pool));
  const observations = createObservationsService(
    core,
    createObservationsRepository(pool),
  );
  return createApp(config, pool, {
    patients: withLogging(core, logs),
    patientsFhir: withFhirPatientLogging(core, logs),
    patientsRaw: core,
    observations: withFhirObservationLogging(observations, logs),
    studies: createImagingStudiesService(
      core,
      createImagingStudiesRepository(pool),
    ),
    dcmtk: createDcmtkRunner({
      dcmtkPath: null,
      maxBufferBytes: dcm2jsonMaxBufferBytes(config.uploadMaxMb),
    }),
    logs,
  });
}

beforeEach(async () => {
  await resetTables(pool);
});

afterAll(async () => {
  await pool.end();
});

describe("API over PostgreSQL", () => {
  it("reports the database as ok on the health endpoint", async () => {
    const res = await request(buildApp()).get("/api/health");
    const body: unknown = res.body;
    expect(res.status).toBe(200);
    expect(body).toEqual({ status: "ok", database: "ok" });
  });

  it("creates, reads, updates and deletes a patient", async () => {
    const app = buildApp();

    const created = await request(app).post("/api/patients").send(valid);
    const createdBody: unknown = created.body;
    expect(created.status).toBe(201);
    expect(createdBody).toMatchObject({ id: 1, ...valid });

    const read = await request(app).get("/api/patients/1");
    const readBody: unknown = read.body;
    expect(read.status).toBe(200);
    expect(readBody).toEqual(createdBody);

    const updated = await request(app)
      .put("/api/patients/1")
      .send({ ...valid, familyName: "Lim" });
    const updatedBody: unknown = updated.body;
    expect(updated.status).toBe(200);
    expect(updatedBody).toMatchObject({ id: 1, familyName: "Lim" });

    const removed = await request(app).delete("/api/patients/1");
    expect(removed.status).toBe(204);
    const after = await request(app).get("/api/patients/1");
    expect(after.status).toBe(404);
  });

  it("returns 409 for a duplicate MRN from the unique constraint", async () => {
    const app = buildApp();
    await request(app).post("/api/patients").send(valid);
    const res = await request(app).post("/api/patients").send(valid);
    const body: unknown = res.body;
    expect(res.status).toBe(409);
    expect(body).toMatchObject({ error: { code: "CONFLICT" } });
  });

  it("blocks deleting a patient that has observations (FR-04)", async () => {
    const app = buildApp();
    await request(app).post("/api/patients").send(valid);
    const observation = await request(app)
      .post("/fhir/Observation")
      .send({
        resourceType: "Observation",
        status: "final",
        code: { coding: [{ system: "http://loinc.org", code: "29463-7" }] },
        subject: { reference: "Patient/1" },
        valueQuantity: { value: 68.5, unit: "kg" },
      });
    expect(observation.status).toBe(201);

    const res = await request(app).delete("/api/patients/1");
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: { code: "CONFLICT" } });
  });

  it("returns 409 when an update takes another patient's MRN", async () => {
    const app = buildApp();
    await request(app).post("/api/patients").send(valid);
    await request(app)
      .post("/api/patients")
      .send({ ...valid, mrn: "MRN0002" });
    const res = await request(app)
      .put("/api/patients/2")
      .send({ ...valid, mrn: "MRN0001" });
    expect(res.status).toBe(409);
  });

  it("returns 404, not 500, for the largest valid id", async () => {
    const res = await request(buildApp()).get("/api/patients/2147483647");
    expect(res.status).toBe(404);
  });

  it("returns 400 for an id outside the 4-byte range", async () => {
    const res = await request(buildApp()).get("/api/patients/2147483648");
    expect(res.status).toBe(400);
  });

  it("writes log rows that point at the patient while it exists", async () => {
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
      },
    ]);
  });

  it("clears patientId on old log rows after the patient is deleted", async () => {
    const app = buildApp();
    await request(app).post("/api/patients").send(valid);
    await request(app).delete("/api/patients/1");
    const res = await request(app).get("/api/logs");
    const body: unknown = res.body;
    expect(body).toMatchObject([
      { action: "PATIENT_DELETE", status: "SUCCESS", patientId: null },
      { action: "PATIENT_CREATE", status: "SUCCESS", patientId: null },
    ]);
  });

  it("logs a failed create and filters it by status", async () => {
    const app = buildApp();
    await request(app).post("/api/patients").send(valid);
    await request(app).post("/api/patients").send(valid);
    const res = await request(app).get("/api/logs").query({ status: "ERROR" });
    const body: unknown = res.body;
    expect(body).toMatchObject([
      { action: "PATIENT_CREATE", status: "ERROR", patientId: null },
    ]);
  });
});
