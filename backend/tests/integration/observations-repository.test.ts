import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { ObservationInput } from "../../src/modules/fhir/observation.js";
import { createObservationsRepository } from "../../src/modules/fhir/observations-repository.js";
import type { PatientInput } from "../../src/modules/patients/patient.js";
import { createPatientsRepository } from "../../src/modules/patients/patients-repository.js";
import { createTestPool, resetTables } from "../helpers/test-db.js";

const pool = createTestPool();
const patients = createPatientsRepository(pool);
const observations = createObservationsRepository(pool);

const patientInput: PatientInput = {
  mrn: "MRN0001",
  familyName: "Tan",
  givenName: "Mei",
  birthDate: "1990-05-17",
  gender: "female",
};

const input: ObservationInput = {
  patientId: 1,
  status: "final",
  code: "29463-7",
  codeSystem: "http://loinc.org",
  display: "Body weight",
  valueNumber: 68.5,
  valueUnit: "kg",
  valueText: null,
  effectiveAt: "2026-12-11T09:30:00.000Z",
};

beforeEach(async () => {
  await resetTables(pool);
  await patients.create(patientInput);
});

afterAll(async () => {
  await pool.end();
});

describe("observations repository (PostgreSQL)", () => {
  it("creates a quantity observation and returns camelCase fields", async () => {
    const observation = await observations.create(input);
    expect(observation).toMatchObject({
      id: 1,
      patientId: 1,
      status: "final",
      code: "29463-7",
      codeSystem: "http://loinc.org",
      display: "Body weight",
      valueNumber: 68.5,
      valueUnit: "kg",
      valueText: null,
      effectiveAt: "2026-12-11T09:30:00.000Z",
    });
    expect(Number.isNaN(Date.parse(observation.createdAt))).toBe(false);
  });

  it("stores a text observation with null numeric fields", async () => {
    const observation = await observations.create({
      ...input,
      valueNumber: null,
      valueUnit: null,
      valueText: "Patient reports feeling well.",
      effectiveAt: null,
    });
    expect(observation).toMatchObject({
      valueNumber: null,
      valueUnit: null,
      valueText: "Patient reports feeling well.",
      effectiveAt: null,
    });
  });

  it("finds an observation by id and returns null when missing", async () => {
    const created = await observations.create(input);
    expect(await observations.findById(created.id)).toEqual(created);
    expect(await observations.findById(999)).toBeNull();
  });

  it("lists observations for one patient only, ordered by id", async () => {
    const second = await patients.create({
      ...patientInput,
      mrn: "MRN0002",
    });
    await observations.create(input);
    await observations.create(input);
    await observations.create({ ...input, patientId: second.id });

    const list = await observations.listByPatient(1);
    expect(list.map((observation) => observation.id)).toEqual([1, 2]);
  });

  it("accepts a numeric value at the database precision limit", async () => {
    const observation = await observations.create({
      ...input,
      valueNumber: 123456789.1234,
    });
    expect(observation.valueNumber).toBe(123456789.1234);
  });
});
