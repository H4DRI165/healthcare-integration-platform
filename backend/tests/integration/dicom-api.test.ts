import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Express } from "express";
import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import {
  createDcmtkRunner,
  dcm2jsonMaxBufferBytes,
} from "../../src/modules/dicom/dcmtk-runner.js";
import { createImagingStudiesRepository } from "../../src/modules/dicom/imaging-studies-repository.js";
import { createImagingStudiesService } from "../../src/modules/dicom/imaging-studies-service.js";
import { createObservationsRepository } from "../../src/modules/fhir/observations-repository.js";
import { createObservationsService } from "../../src/modules/fhir/observations-service.js";
import { createLogsRepository } from "../../src/modules/logs/logs-repository.js";
import { createLogsService } from "../../src/modules/logs/logs-service.js";
import { createPatientsRepository } from "../../src/modules/patients/patients-repository.js";
import { createPatientsService } from "../../src/modules/patients/patients-service.js";
import type { Config } from "../../src/shared/config.js";
import { testConfig } from "../helpers/test-config.js";
import { createTestPool, resetTables } from "../helpers/test-db.js";

const pool = createTestPool();

const patient = {
  mrn: "MRN0001",
  familyName: "Tan",
  givenName: "Mei",
  birthDate: "1990-05-17",
  gender: "female",
};

let root: string;
let config: Config;

beforeEach(async () => {
  await resetTables(pool);
  root = await mkdtemp(path.join(tmpdir(), "hip-dicom-api-"));
  config = {
    ...testConfig,
    tmpDir: path.join(root, "tmp"),
    storageDir: path.join(root, "storage"),
  };
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

afterAll(async () => {
  await pool.end();
});

// Real repositories and real dcm2json. Logging wrappers are not under test.
function buildApp(): Express {
  const logs = createLogsService(createLogsRepository(pool));
  const core = createPatientsService(createPatientsRepository(pool));
  return createApp(config, pool, {
    patients: core,
    patientsFhir: core,
    patientsRaw: core,
    observations: createObservationsService(
      core,
      createObservationsRepository(pool),
    ),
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

function upload(app: Express, sample: string) {
  const file = fileURLToPath(
    new URL(`../../../samples/dicom/${sample}`, import.meta.url),
  );
  return request(app).post("/api/dicom/upload").attach("file", file);
}

describe("DICOM API over PostgreSQL", () => {
  it("links the CT study to the patient with the same MRN", async () => {
    const app = buildApp();
    await request(app).post("/api/patients").send(patient);

    const res = await upload(app, "ct-study.dcm");

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      patientId: 1,
      dicomPatientId: "MRN0001",
      studyInstanceUid: "1.2.826.0.1.3680043.10.5432.1",
      studyDate: "2026-12-12",
      modality: "CT",
    });
    const read = await request(app).get("/api/imaging-studies/1");
    expect(read.body).toEqual(res.body);
  });

  it("stores the MR study unlinked when the MRN is unknown", async () => {
    const app = buildApp();

    const res = await upload(app, "mr-study.dcm");

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      patientId: null,
      dicomPatientId: "MRN0002",
    });
    const list = await request(app).get("/api/imaging-studies");
    expect(list.body).toHaveLength(1);
  });

  it("returns 409 for a repeated study and logs both outcomes", async () => {
    const app = buildApp();
    await upload(app, "ct-study.dcm");

    const res = await upload(app, "ct-study.dcm");

    expect(res.status).toBe(409);
    expect(await readdir(config.storageDir)).toHaveLength(1);
    expect(await readdir(config.tmpDir)).toEqual([]);
    const logs = await request(app).get("/api/logs").query({ source: "DICOM" });
    expect(logs.body).toMatchObject([
      { status: "ERROR" },
      { status: "SUCCESS" },
    ]);
  });
});
