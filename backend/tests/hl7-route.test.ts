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

const a04 = [
  "MSH|^~\\&|REG|HOSP|HIP|HOSP|20261212090000||ADT^A04|MSG00001|P|2.5",
  "PID|1||MRN0001^^^HOSP^MR||Tan^Mei||19900517|F",
  "PV1|1|O",
].join("\r");

const a08 = [
  "MSH|^~\\&|REG|HOSP|HIP|HOSP|20261212091500||ADT^A08|MSG00002|P|2.5",
  "PID|1||MRN0001^^^HOSP^MR||Lim^Mei||19900517|F",
  "PV1|1|O",
].join("\r");

const unsupported = [
  "MSH|^~\\&|REG|HOSP|HIP|HOSP|20261212093000||ORM^O01|MSG00003|P|2.5",
  "PID|1||MRN0001^^^HOSP^MR||Tan^Mei||19900517|F",
].join("\r");

const missingPid = [
  "MSH|^~\\&|REG|HOSP|HIP|HOSP|20261212094500||ADT^A04|MSG00004|P|2.5",
  "PV1|1|O",
].join("\r");

interface LogRow {
  source: string;
  action: string;
  status: string;
  patientId: number | null;
}

function isLogRow(value: unknown): value is LogRow {
  return (
    typeof value === "object" &&
    value !== null &&
    "source" in value &&
    typeof value.source === "string" &&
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

function msaFields(text: string): string[] {
  const msa = text.split("\r").find((segment) => segment.startsWith("MSA|"));
  if (msa === undefined) {
    throw new Error("ACK has no MSA segment");
  }
  return msa.split("|");
}

async function hl7Logs(app: Express): Promise<LogRow[]> {
  const res = await request(app).get("/api/logs").query({ source: "HL7V2" });
  expect(res.status).toBe(200);
  if (!isLogRows(res.body)) {
    throw new Error("Expected an array of HL7V2 log rows");
  }
  return res.body;
}

function postMessage(app: Express, text: string) {
  return request(app)
    .post("/api/hl7/messages")
    .set("Content-Type", "text/plain")
    .send(text);
}

describe("POST /api/hl7/messages", () => {
  it("creates a patient for ADT^A04 and returns ACK AA", async () => {
    const app = buildApp();
    const res = await postMessage(app, a04);

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("text/plain");
    expect(msaFields(res.text)).toEqual([
      "MSA",
      "AA",
      "MSG00001",
      "Patient MRN0001 created",
    ]);
    const patients = await request(app).get("/api/patients");
    expect(patients.body).toMatchObject([
      { mrn: "MRN0001", familyName: "Tan" },
    ]);
  });

  it("updates a patient for ADT^A08", async () => {
    const app = buildApp();
    await postMessage(app, a04);
    const res = await postMessage(app, a08);

    expect(msaFields(res.text)[1]).toBe("AA");
    const patient = await request(app).get("/api/patients/1");
    expect(patient.body).toMatchObject({
      mrn: "MRN0001",
      familyName: "Lim",
    });
  });

  it("returns ACK AE for a duplicate A04 and logs the error", async () => {
    const app = buildApp();
    await postMessage(app, a04);
    const res = await postMessage(app, a04);

    expect(msaFields(res.text)[1]).toBe("AE");
    expect(msaFields(res.text)[2]).toBe("MSG00001");
    const rows = await hl7Logs(app);
    expect(rows[0]).toMatchObject({
      source: "HL7V2",
      action: "ADT_A04",
      status: "ERROR",
      patientId: null,
    });
    expect(rows[1]).toMatchObject({ action: "ADT_A04", status: "SUCCESS" });
  });

  it("returns ACK AE for A08 with an unknown MRN", async () => {
    const app = buildApp();
    const res = await postMessage(app, a08);

    expect(msaFields(res.text)[1]).toBe("AE");
    expect(msaFields(res.text)[3]).toContain("not found");
  });

  it("returns ACK AR for an unsupported message type", async () => {
    const app = buildApp();
    const res = await postMessage(app, unsupported);

    expect(msaFields(res.text)[1]).toBe("AR");
    const rows = await hl7Logs(app);
    expect(rows[0]).toMatchObject({
      action: "HL7_PARSE_ERROR",
      status: "ERROR",
    });
  });

  it("returns ACK AR and echoes the control id when PID is missing", async () => {
    const app = buildApp();
    const res = await postMessage(app, missingPid);

    expect(msaFields(res.text)[1]).toBe("AR");
    expect(msaFields(res.text)[2]).toBe("MSG00004");
    expect(msaFields(res.text)[3]).toContain("PID");
  });

  it("accepts line feeds instead of carriage returns", async () => {
    const app = buildApp();
    const res = await postMessage(app, a04.replace(/\r/g, "\n"));

    expect(msaFields(res.text)[1]).toBe("AA");
  });

  it("returns ACK AR for an empty body", async () => {
    const app = buildApp();
    const res = await postMessage(app, "");

    expect(msaFields(res.text)[1]).toBe("AR");
    expect(msaFields(res.text)[3]).toContain("MSH");
  });

  it("writes one log row for every message, success or failure", async () => {
    const app = buildApp();
    await postMessage(app, a04);
    await postMessage(app, a04);
    await postMessage(app, missingPid);

    const rows = await hl7Logs(app);
    expect(rows).toHaveLength(3);
    expect(rows.map((row) => row.status)).toEqual([
      "ERROR",
      "ERROR",
      "SUCCESS",
    ]);
    expect(rows[2]).toMatchObject({ patientId: 1 });
  });
});
