import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { PatientInput } from "../../src/modules/patients/patient.js";
import { createPatientsRepository } from "../../src/modules/patients/patients-repository.js";
import { ConflictError } from "../../src/shared/errors.js";
import { createTestPool, resetTables } from "../helpers/test-db.js";

const pool = createTestPool();
const repository = createPatientsRepository(pool);

const input: PatientInput = {
  mrn: "MRN0001",
  familyName: "Tan",
  givenName: "Mei",
  birthDate: "1990-05-17",
  gender: "female",
};

beforeEach(async () => {
  await resetTables(pool);
});

afterAll(async () => {
  await pool.end();
});

describe("patients repository (PostgreSQL)", () => {
  it("creates a patient and returns camelCase fields", async () => {
    const patient = await repository.create(input);
    expect(patient).toMatchObject({ id: 1, ...input });
    expect(Number.isNaN(Date.parse(patient.createdAt))).toBe(false);
    expect(patient.updatedAt).toBe(patient.createdAt);
  });

  it("keeps the birth date as written, with no timezone shift", async () => {
    for (const birthDate of ["2000-01-01", "1999-12-31", "2024-02-29"]) {
      const patient = await repository.create({
        ...input,
        mrn: `MRN-${birthDate}`,
        birthDate,
      });
      expect(patient.birthDate).toBe(birthDate);
    }
  });

  it("rejects a duplicate MRN with ConflictError", async () => {
    await repository.create(input);
    await expect(repository.create(input)).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it("lists patients ordered by id", async () => {
    await repository.create(input);
    await repository.create({ ...input, mrn: "MRN0002" });
    const patients = await repository.list();
    expect(patients.map((patient) => patient.mrn)).toEqual([
      "MRN0001",
      "MRN0002",
    ]);
  });

  it("searches by family name and identifier", async () => {
    await repository.create(input);
    await repository.create({
      ...input,
      mrn: "MRN0002",
      familyName: "Lim",
    });

    const byFamily = await repository.search({ family: "tan" });
    expect(byFamily.map((patient) => patient.mrn)).toEqual(["MRN0001"]);

    const byIdentifier = await repository.search({ identifier: "MRN0002" });
    expect(byIdentifier.map((patient) => patient.mrn)).toEqual(["MRN0002"]);

    const both = await repository.search({
      family: "Tan",
      identifier: "MRN0002",
    });
    expect(both).toEqual([]);
  });

  it("returns every patient when the search has no filters", async () => {
    await repository.create(input);
    await repository.create({ ...input, mrn: "MRN0002" });
    expect(await repository.search({})).toHaveLength(2);
  });

  it("finds a patient by id and returns null when missing", async () => {
    const created = await repository.create(input);
    expect(await repository.findById(created.id)).toEqual(created);
    expect(await repository.findById(999)).toBeNull();
  });

  it("updates a patient and moves updatedAt forward", async () => {
    const created = await repository.create(input);
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 10);
    });
    const updated = await repository.update(created.id, {
      ...input,
      familyName: "Lim",
    });
    expect(updated).toMatchObject({ id: created.id, familyName: "Lim" });
    expect(updated?.createdAt).toBe(created.createdAt);
    expect(Date.parse(updated?.updatedAt ?? "")).toBeGreaterThan(
      Date.parse(created.updatedAt),
    );
  });

  it("returns null when updating an unknown id", async () => {
    expect(await repository.update(999, input)).toBeNull();
  });

  it("rejects an update to an MRN owned by another patient", async () => {
    await repository.create(input);
    const second = await repository.create({ ...input, mrn: "MRN0002" });
    await expect(
      repository.update(second.id, { ...input, mrn: "MRN0001" }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("deletes a patient once", async () => {
    const created = await repository.create(input);
    expect(await repository.delete(created.id)).toBe(true);
    expect(await repository.delete(created.id)).toBe(false);
    expect(await repository.findById(created.id)).toBeNull();
  });
});
