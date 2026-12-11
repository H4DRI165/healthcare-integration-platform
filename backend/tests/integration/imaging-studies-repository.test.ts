import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { ImagingStudyInput } from "../../src/modules/dicom/imaging-study.js";
import { createImagingStudiesRepository } from "../../src/modules/dicom/imaging-studies-repository.js";
import type { PatientInput } from "../../src/modules/patients/patient.js";
import { createPatientsRepository } from "../../src/modules/patients/patients-repository.js";
import { ConflictError } from "../../src/shared/errors.js";
import { createTestPool, resetTables } from "../helpers/test-db.js";

const pool = createTestPool();
const patients = createPatientsRepository(pool);
const studies = createImagingStudiesRepository(pool);

const patientInput: PatientInput = {
  mrn: "MRN0001",
  familyName: "Tan",
  givenName: "Mei",
  birthDate: "1990-05-17",
  gender: "female",
};

const input: ImagingStudyInput = {
  patientId: 1,
  dicomPatientId: "MRN0001",
  studyInstanceUid: "1.2.826.0.1.3680043.10.5432.1",
  studyDate: "2026-12-12",
  modality: "CT",
  studyDescription: "Synthetic CT Head",
  fileName: "file-1.dcm",
  metadata: { "00100020": { vr: "LO", Value: ["MRN0001"] } },
};

beforeEach(async () => {
  await resetTables(pool);
  await patients.create(patientInput);
});

afterAll(async () => {
  await pool.end();
});

describe("imaging studies repository (PostgreSQL)", () => {
  it("creates a linked study and returns camelCase fields", async () => {
    const study = await studies.create(input);

    expect(study).toMatchObject({
      id: 1,
      patientId: 1,
      dicomPatientId: "MRN0001",
      studyInstanceUid: "1.2.826.0.1.3680043.10.5432.1",
      studyDate: "2026-12-12",
      modality: "CT",
      studyDescription: "Synthetic CT Head",
      fileName: "file-1.dcm",
    });
    expect(study.metadata).toEqual({
      "00100020": { vr: "LO", Value: ["MRN0001"] },
    });
  });

  it("stores an unlinked study with a null patient id", async () => {
    const study = await studies.create({
      ...input,
      patientId: null,
      dicomPatientId: "MRN9999",
      studyInstanceUid: "1.2.826.0.1.3680043.10.5432.9",
    });

    expect(study.patientId).toBeNull();
    expect(study.dicomPatientId).toBe("MRN9999");
  });

  it("rejects a duplicate Study Instance UID with a conflict", async () => {
    await studies.create(input);

    await expect(studies.create(input)).rejects.toBeInstanceOf(ConflictError);
  });

  it("returns null for an unknown id and lists studies in id order", async () => {
    const first = await studies.create(input);
    const second = await studies.create({
      ...input,
      studyInstanceUid: "1.2.826.0.1.3680043.10.5432.2",
    });

    expect(await studies.findById(99)).toBeNull();
    expect(await studies.list()).toEqual([first, second]);
  });

  it("blocks deleting a patient that has an imaging study", async () => {
    await studies.create(input);

    await expect(patients.delete(1)).rejects.toBeInstanceOf(ConflictError);
  });
});
