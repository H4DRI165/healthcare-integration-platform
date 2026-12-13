import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import {
  createAppServices,
  createPostgresAdapters,
} from "../../src/compose-services.js";
import {
  createDcmtkRunner,
  dcm2jsonMaxBufferBytes,
} from "../../src/modules/dicom/dcmtk-runner.js";
import { testConfig } from "../helpers/test-config.js";
import { createTestPool, resetTables } from "../helpers/test-db.js";

const pool = createTestPool();

function buildApp(): Express {
  const dcmtk = createDcmtkRunner({
    dcmtkPath: null,
    maxBufferBytes: dcm2jsonMaxBufferBytes(testConfig.uploadMaxMb),
  });
  return createApp(
    testConfig,
    pool,
    createAppServices(createPostgresAdapters(pool, dcmtk)),
  );
}

beforeEach(async () => {
  await resetTables(pool);
});

afterAll(async () => {
  await pool.end();
});

describe("NUL character in input", () => {
  it("answers HL7 with AR and still writes the log row", async () => {
    const app = buildApp();
    const message = [
      "MSH|^~\\&|REG|HOSP|HIP|HOSP|20261212090000||ADT^A04|MSG00001|P|2.5",
      "PID|1||MRN0001^^^HOSP^MR||Tan^Mei||19900517|F",
      "PV1|1|O|WARD\u0000",
    ].join("\r");

    const res = await request(app)
      .post("/api/hl7/messages")
      .set("Content-Type", "text/plain")
      .send(message);
    const logs = await request(app).get("/api/logs");

    expect(res.text).toContain("MSA|AR|MSG00001");
    expect(logs.body).toMatchObject([
      { source: "HL7V2", action: "HL7_PARSE_ERROR", status: "ERROR" },
    ]);
  });

  it("returns 400 for a FHIR Patient and logs it", async () => {
    const app = buildApp();

    const res = await request(app)
      .post("/fhir/Patient")
      .send({
        resourceType: "Patient",
        identifier: [{ value: "MRN0001" }],
        name: [{ family: "Ta\u0000n", given: ["Mei"] }],
        gender: "female",
        birthDate: "1990-05-17",
      });
    const logs = await request(app).get("/api/logs");

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ resourceType: "OperationOutcome" });
    expect(logs.body).toMatchObject([
      { source: "FHIR", action: "FHIR_REQUEST_REJECTED", status: "ERROR" },
    ]);
  });
});
