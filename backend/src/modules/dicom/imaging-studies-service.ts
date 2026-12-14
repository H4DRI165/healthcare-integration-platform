import { NotFoundError } from "../../shared/errors.js";
import type { PatientsService } from "../patients/patients-service.js";
import type { DicomTags } from "./dicom-tag-parser.js";
import type { ImagingStudy } from "./imaging-study.js";
import type { ImagingStudiesRepository } from "./imaging-studies-repository.js";

export interface ImagingStudiesService {
  list(): Promise<ImagingStudy[]>;
    getById(id: number): Promise<ImagingStudy>;
  listByPatient(patientId: number): Promise<ImagingStudy[]>;
  // Stores one parsed study and links it by MRN. A PatientID that matches no
  // patient is stored with a null patientId, which is the unlinked flag
  // (FR-32).
  storeStudy(tags: DicomTags, fileName: string | null): Promise<ImagingStudy>;
}

export function createImagingStudiesService(
  patients: PatientsService,
  repository: ImagingStudiesRepository,
): ImagingStudiesService {
  return {
        list: () => repository.list(),

    async listByPatient(patientId) {
      // Unknown patient gives 404, as in observation search.
      await patients.getById(patientId);
      return repository.listByPatient(patientId);
    },

    async getById(id) {
      const study = await repository.findById(id);
      if (study === null) {
        throw new NotFoundError(`Imaging study ${String(id)} not found`);
      }
      return study;
    },

    async storeStudy(tags, fileName) {
      // The patients service is the only place patient identity is read, so
      // this module never queries the patients table itself (ADR-007).
      const patient =
        tags.patientId === null
          ? null
          : await patients.findByMrn(tags.patientId);
      return repository.create({
        patientId: patient === null ? null : patient.id,
        dicomPatientId: tags.patientId,
        studyInstanceUid: tags.studyInstanceUid,
        studyDate: tags.studyDate,
        modality: tags.modality,
        studyDescription: tags.studyDescription,
        fileName,
        metadata: tags.metadata,
      });
    },
  };
}
