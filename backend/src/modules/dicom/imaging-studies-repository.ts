import type { Pool } from "../../shared/database.js";
import { ConflictError } from "../../shared/errors.js";
import { UNIQUE_VIOLATION, hasPgCode } from "../../shared/pg-errors.js";
import type { DicomMetadata } from "./dicom-tag-parser.js";
import type { ImagingStudy, ImagingStudyInput } from "./imaging-study.js";

// SQL only. No business rules here (docs/02, section 3).
export interface ImagingStudiesRepository {
  list(): Promise<ImagingStudy[]>;
    findById(id: number): Promise<ImagingStudy | null>;
  listByPatient(patientId: number): Promise<ImagingStudy[]>;
  create(input: ImagingStudyInput): Promise<ImagingStudy>;
}

type ImagingStudyRow = {
  id: number;
  patient_id: number | null;
  dicom_patient_id: string | null;
  study_instance_uid: string;
  study_date: string | null;
  modality: string | null;
  study_description: string | null;
  file_name: string | null;
  metadata: unknown;
  created_at: Date;
};

// Same reason as the patients repository: to_char keeps the date a
// YYYY-MM-DD string instead of a JS Date that a timezone could shift.
const COLUMNS = `id, patient_id, dicom_patient_id, study_instance_uid,
  to_char(study_date, 'YYYY-MM-DD') AS study_date,
  modality, study_description, file_name, metadata, created_at`;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// pg parses jsonb into an object. Anything else becomes an empty object so the
// API shape stays predictable.
function toMetadata(value: unknown): DicomMetadata {
  return isRecord(value) ? value : {};
}

function toImagingStudy(row: ImagingStudyRow): ImagingStudy {
  return {
    id: row.id,
    patientId: row.patient_id,
    dicomPatientId: row.dicom_patient_id,
    studyInstanceUid: row.study_instance_uid,
    studyDate: row.study_date,
    modality: row.modality,
    studyDescription: row.study_description,
    fileName: row.file_name,
    metadata: toMetadata(row.metadata),
    createdAt: row.created_at.toISOString(),
  };
}

function firstRow(rows: ImagingStudyRow[]): ImagingStudyRow {
  const row = rows[0];
  if (row === undefined) {
    throw new Error("Query returned no row");
  }
  return row;
}

export function createImagingStudiesRepository(
  pool: Pool,
): ImagingStudiesRepository {
  return {
    async list() {
      const result = await pool.query<ImagingStudyRow>(
        `SELECT ${COLUMNS} FROM imaging_studies ORDER BY id`,
      );
      return result.rows.map(toImagingStudy);
    },

        async listByPatient(patientId) {
      const result = await pool.query<ImagingStudyRow>(
        `SELECT ${COLUMNS} FROM imaging_studies
         WHERE patient_id = $1
         ORDER BY id`,
        [patientId],
      );
      return result.rows.map(toImagingStudy);
    },

    async findById(id) {
      const result = await pool.query<ImagingStudyRow>(
        `SELECT ${COLUMNS} FROM imaging_studies WHERE id = $1`,
        [id],
      );
      const row = result.rows[0];
      return row === undefined ? null : toImagingStudy(row);
    },

    async create(input) {
      try {
        const result = await pool.query<ImagingStudyRow>(
          `INSERT INTO imaging_studies
             (patient_id, dicom_patient_id, study_instance_uid, study_date,
              modality, study_description, file_name, metadata)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
           RETURNING ${COLUMNS}`,
          [
            input.patientId,
            input.dicomPatientId,
            input.studyInstanceUid,
            input.studyDate,
            input.modality,
            input.studyDescription,
            input.fileName,
            JSON.stringify(input.metadata),
          ],
        );
        return toImagingStudy(firstRow(result.rows));
      } catch (error) {
        // The unique constraint is the source of truth, as with patient MRNs.
        if (hasPgCode(error, UNIQUE_VIOLATION)) {
          throw new ConflictError(
            "A study with this Study Instance UID already exists",
          );
        }
        throw error;
      }
    },
  };
}
