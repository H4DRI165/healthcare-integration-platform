import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { LogEntryInput } from "../../src/modules/logs/log.js";
import { createLogsRepository } from "../../src/modules/logs/logs-repository.js";
import { createPatientsRepository } from "../../src/modules/patients/patients-repository.js";
import { createTestPool, resetTables } from "../helpers/test-db.js";

const pool = createTestPool();
const logs = createLogsRepository(pool);
const patients = createPatientsRepository(pool);

function entry(overrides: Partial<LogEntryInput> = {}): LogEntryInput {
  return {
    source: "API",
    action: "TEST",
    status: "SUCCESS",
    patientId: null,
    message: null,
    rawPayload: null,
    ...overrides,
  };
}

beforeEach(async () => {
  await resetTables(pool);
});

afterAll(async () => {
  await pool.end();
});

describe("logs repository (PostgreSQL)", () => {
  it("stores an entry and returns it with camelCase fields", async () => {
    await logs.insert(
      entry({ action: "PATIENT_CREATE", message: "ok", rawPayload: "{}" }),
    );
    const rows = await logs.list({ limit: 10 });
    expect(rows).toMatchObject([
      {
        id: 1,
        source: "API",
        action: "PATIENT_CREATE",
        status: "SUCCESS",
        patientId: null,
        message: "ok",
        rawPayload: "{}",
      },
    ]);
    expect(Number.isNaN(Date.parse(rows[0]?.createdAt ?? ""))).toBe(false);
  });

  it("lists newest first", async () => {
    await logs.insert(entry({ message: "first" }));
    await logs.insert(entry({ message: "second" }));
    const rows = await logs.list({ limit: 10 });
    expect(rows.map((row) => row.message)).toEqual(["second", "first"]);
  });

  it("filters by source and status", async () => {
    await logs.insert(entry({ source: "API", status: "SUCCESS" }));
    await logs.insert(entry({ source: "FHIR", status: "ERROR" }));
    await logs.insert(entry({ source: "FHIR", status: "SUCCESS" }));

    const fhir = await logs.list({ source: "FHIR", limit: 10 });
    expect(fhir).toHaveLength(2);

    const errors = await logs.list({ status: "ERROR", limit: 10 });
    expect(errors).toMatchObject([{ source: "FHIR", status: "ERROR" }]);

    const both = await logs.list({
      source: "FHIR",
      status: "SUCCESS",
      limit: 10,
    });
    expect(both).toHaveLength(1);
  });

  it("applies the limit", async () => {
    await logs.insert(entry({ message: "a" }));
    await logs.insert(entry({ message: "b" }));
    await logs.insert(entry({ message: "c" }));
    const rows = await logs.list({ limit: 2 });
    expect(rows.map((row) => row.message)).toEqual(["c", "b"]);
  });

  it("keeps the log row and clears patientId when the patient is deleted", async () => {
    const patient = await patients.create({
      mrn: "MRN0001",
      familyName: "Tan",
      givenName: "Mei",
      birthDate: "1990-05-17",
      gender: "female",
    });
    await logs.insert(entry({ patientId: patient.id }));
    await patients.delete(patient.id);
    const rows = await logs.list({ limit: 10 });
    expect(rows).toMatchObject([{ patientId: null }]);
  });
});
