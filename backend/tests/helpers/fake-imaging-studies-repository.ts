import type { ImagingStudy } from "../../src/modules/dicom/imaging-study.js";
import type { ImagingStudiesRepository } from "../../src/modules/dicom/imaging-studies-repository.js";
import { createImagingStudiesService } from "../../src/modules/dicom/imaging-studies-service.js";
import type { ImagingStudiesService } from "../../src/modules/dicom/imaging-studies-service.js";
import type { PatientsService } from "../../src/modules/patients/patients-service.js";

// In-memory stand-in for the SQL repository. It does not enforce the unique
// study_instance_uid constraint; that is covered against PostgreSQL.
export function createFakeImagingStudiesRepository(): ImagingStudiesRepository {
  const rows = new Map<number, ImagingStudy>();
  let nextId = 1;

  return {
    list: () => Promise.resolve([...rows.values()]),

    findById: (id) => Promise.resolve(rows.get(id) ?? null),

    create: (input) => {
      const study: ImagingStudy = {
        id: nextId,
        ...input,
        createdAt: new Date().toISOString(),
      };
      nextId += 1;
      rows.set(study.id, study);
      return Promise.resolve(study);
    },
  };
}

export function createTestImagingStudiesService(
  patients: PatientsService,
): ImagingStudiesService {
  return createImagingStudiesService(
    patients,
    createFakeImagingStudiesRepository(),
  );
}
