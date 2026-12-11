import { describe, expect, it } from "vitest";
import type { DicomTags } from "../src/modules/dicom/dicom-tag-parser.js";
import { createImagingStudiesService } from "../src/modules/dicom/imaging-studies-service.js";
import type { PatientInput } from "../src/modules/patients/patient.js";
import { NotFoundError } from "../src/shared/errors.js";
import { createFakeImagingStudiesRepository } from "./helpers/fake-imaging-studies-repository.js";
import { createTestPatientsService } from "./helpers/fake-patients-repository.js";

const patientInput: PatientInput = {
  mrn: "MRN0001",
  familyName: "Tan",
  givenName: "Mei",
  birthDate: "1990-05-17",
  gender: "female",
};

function tagsFor(patientId: string | null): DicomTags {
  return {
    patientId,
    patientName: "SYNTHETIC^PATIENT",
    patientBirthDate: "1980-01-01",
    patientSex: "O",
    studyInstanceUid: "1.2.826.0.1.3680043.10.5432.1",
    studyDate: "2026-12-12",
    modality: "CT",
    studyDescription: "Synthetic CT Head",
    metadata: { "00100020": { vr: "LO", Value: [patientId] } },
  };
}

function setup() {
  const patients = createTestPatientsService();
  const service = createImagingStudiesService(
    patients,
    createFakeImagingStudiesRepository(),
  );
  return { patients, service };
}

describe("imaging studies service", () => {
  it("links a study when the DICOM PatientID matches a patient MRN", async () => {
    const { patients, service } = setup();
    const patient = await patients.create(patientInput);

    const study = await service.storeStudy(tagsFor("MRN0001"), "file-1.dcm");

    expect(study).toMatchObject({
      patientId: patient.id,
      dicomPatientId: "MRN0001",
      studyInstanceUid: "1.2.826.0.1.3680043.10.5432.1",
      studyDate: "2026-12-12",
      modality: "CT",
      studyDescription: "Synthetic CT Head",
      fileName: "file-1.dcm",
    });
  });

  it("stores an unlinked study when no patient has that MRN", async () => {
    const { service } = setup();

    const study = await service.storeStudy(tagsFor("MRN9999"), "file-2.dcm");

    // A null patientId is the unlinked flag (FR-32).
    expect(study.patientId).toBeNull();
    expect(study.dicomPatientId).toBe("MRN9999");
    expect(study.studyInstanceUid).toBe("1.2.826.0.1.3680043.10.5432.1");
  });

  it("stores an unlinked study when the file has no PatientID", async () => {
    const { service } = setup();

    const study = await service.storeStudy(tagsFor(null), null);

    expect(study.patientId).toBeNull();
    expect(study.dicomPatientId).toBeNull();
    expect(study.fileName).toBeNull();
  });

  it("keeps the raw metadata of the mapped tags", async () => {
    const { service } = setup();

    const study = await service.storeStudy(tagsFor("MRN0001"), null);

    expect(study.metadata).toEqual({
      "00100020": { vr: "LO", Value: ["MRN0001"] },
    });
  });

  it("throws NotFoundError for an unknown study id", async () => {
    const { service } = setup();

    await expect(service.getById(99)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("returns stored studies from list and getById", async () => {
    const { service } = setup();
    const first = await service.storeStudy(tagsFor("MRN0001"), null);

    expect(await service.list()).toEqual([first]);
    expect(await service.getById(first.id)).toEqual(first);
  });
});
