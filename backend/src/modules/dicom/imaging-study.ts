import type { DicomMetadata } from "./dicom-tag-parser.js";

// One stored DICOM study, in the camelCase shape used by the API. A null
// patientId means the DICOM PatientID matched no patient MRN (FR-32).
export interface ImagingStudy {
  id: number;
  patientId: number | null;
  dicomPatientId: string | null;
  studyInstanceUid: string;
  studyDate: string | null; // YYYY-MM-DD
  modality: string | null;
  studyDescription: string | null;
  fileName: string | null;
  metadata: DicomMetadata;
  createdAt: string; // ISO 8601
}

// Everything the repository needs to insert. The service decides patientId by
// looking up the MRN through the patients service.
export interface ImagingStudyInput {
  patientId: number | null;
  dicomPatientId: string | null;
  studyInstanceUid: string;
  studyDate: string | null;
  modality: string | null;
  studyDescription: string | null;
  fileName: string | null;
  metadata: DicomMetadata;
}
