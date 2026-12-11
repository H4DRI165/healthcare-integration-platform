import type { Pool } from "../../shared/database.js";
import { ConflictError } from "../../shared/errors.js";
import {
  FOREIGN_KEY_VIOLATION,
  UNIQUE_VIOLATION,
  hasPgCode,
} from "../../shared/pg-errors.js";
import type {
  Gender,
  Patient,
  PatientInput,
  PatientSearch,
} from "./patient.js";

// SQL only. No business rules here (docs/02, section 3).
export interface PatientsRepository {
  list(): Promise<Patient[]>;
  search(filter: PatientSearch): Promise<Patient[]>;
  findById(id: number): Promise<Patient | null>;
  // Used by HL7 (A08 by MRN) and DICOM (study linking by PatientID/MRN).
  findByMrn(mrn: string): Promise<Patient | null>;
  create(input: PatientInput): Promise<Patient>;
  update(id: number, input: PatientInput): Promise<Patient | null>;
  delete(id: number): Promise<boolean>;
}

// gender is typed as Gender because the table has a CHECK constraint.
type PatientRow = {
  id: number;
  mrn: string;
  family_name: string;
  given_name: string;
  birth_date: string;
  gender: Gender;
  created_at: Date;
  updated_at: Date;
};

// Constant text, no user input. to_char keeps the date as YYYY-MM-DD:
// pg would otherwise return a JS Date and timezones could shift the day.
const COLUMNS = `id, mrn, family_name, given_name,
  to_char(birth_date, 'YYYY-MM-DD') AS birth_date,
  gender, created_at, updated_at`;

function toPatient(row: PatientRow): Patient {
  return {
    id: row.id,
    mrn: row.mrn,
    familyName: row.family_name,
    givenName: row.given_name,
    birthDate: row.birth_date,
    gender: row.gender,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function firstRow(rows: PatientRow[]): PatientRow {
  const row = rows[0];
  if (row === undefined) {
    throw new Error("Query returned no row");
  }
  return row;
}

function duplicateMrn(): ConflictError {
  return new ConflictError("A patient with this MRN already exists");
}

export function createPatientsRepository(pool: Pool): PatientsRepository {
  return {
    async list() {
      const result = await pool.query<PatientRow>(
        `SELECT ${COLUMNS} FROM patients ORDER BY id`,
      );
      return result.rows.map(toPatient);
    },

    async search(filter) {
      // Family is compared exactly but without case; the MRN is exact. A
      // null parameter skips that filter.
      const result = await pool.query<PatientRow>(
        `SELECT ${COLUMNS} FROM patients
         WHERE ($1::text IS NULL OR lower(family_name) = lower($1))
           AND ($2::text IS NULL OR mrn = $2)
         ORDER BY id`,
        [filter.family ?? null, filter.identifier ?? null],
      );
      return result.rows.map(toPatient);
    },

    async findById(id) {
      const result = await pool.query<PatientRow>(
        `SELECT ${COLUMNS} FROM patients WHERE id = $1`,
        [id],
      );
      const row = result.rows[0];
      return row === undefined ? null : toPatient(row);
    },

    async findByMrn(mrn) {
      const result = await pool.query<PatientRow>(
        `SELECT ${COLUMNS} FROM patients WHERE mrn = $1`,
        [mrn],
      );
      const row = result.rows[0];
      return row === undefined ? null : toPatient(row);
    },

    async create(input) {
      try {
        const result = await pool.query<PatientRow>(
          `INSERT INTO patients (mrn, family_name, given_name, birth_date, gender)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING ${COLUMNS}`,
          [
            input.mrn,
            input.familyName,
            input.givenName,
            input.birthDate,
            input.gender,
          ],
        );
        return toPatient(firstRow(result.rows));
      } catch (error) {
        // The unique constraint is the source of truth; a check-then-insert
        // would race with a second request.
        if (hasPgCode(error, UNIQUE_VIOLATION)) {
          throw duplicateMrn();
        }
        throw error;
      }
    },

    async update(id, input) {
      try {
        const result = await pool.query<PatientRow>(
          `UPDATE patients
           SET mrn = $1, family_name = $2, given_name = $3,
               birth_date = $4, gender = $5, updated_at = now()
           WHERE id = $6
           RETURNING ${COLUMNS}`,
          [
            input.mrn,
            input.familyName,
            input.givenName,
            input.birthDate,
            input.gender,
            id,
          ],
        );
        const row = result.rows[0];
        return row === undefined ? null : toPatient(row);
      } catch (error) {
        if (hasPgCode(error, UNIQUE_VIOLATION)) {
          throw duplicateMrn();
        }
        throw error;
      }
    },

    async delete(id) {
      try {
        const result = await pool.query("DELETE FROM patients WHERE id = $1", [
          id,
        ]);
        return (result.rowCount ?? 0) > 0;
      } catch (error) {
        // Observations and imaging studies reference patients without
        // ON DELETE, so Postgres blocks the delete (FR-04).
        if (hasPgCode(error, FOREIGN_KEY_VIOLATION)) {
          throw new ConflictError(
            "Patient still has observations or imaging studies",
          );
        }
        throw error;
      }
    },
  };
}
