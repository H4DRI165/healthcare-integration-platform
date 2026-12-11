import type { Pool } from "../../shared/database.js";
import type { Observation, ObservationInput } from "./observation.js";

// SQL only. No business rules here (docs/02, section 3).
export interface ObservationsRepository {
  create(input: ObservationInput): Promise<Observation>;
  findById(id: number): Promise<Observation | null>;
  listByPatient(patientId: number): Promise<Observation[]>;
}

// pg returns numeric as a string by default, so value_number is typed that way
// in the row and converted to a number in toObservation.
type ObservationRow = {
  id: number;
  patient_id: number;
  status: string;
  code: string;
  code_system: string;
  display: string | null;
  value_number: string | null;
  value_unit: string | null;
  value_text: string | null;
  effective_at: Date | null;
  created_at: Date;
};

// Constant text, no user input.
const COLUMNS = `id, patient_id, status, code, code_system, display,
  value_number, value_unit, value_text, effective_at, created_at`;

function toObservation(row: ObservationRow): Observation {
  return {
    id: row.id,
    patientId: row.patient_id,
    status: row.status,
    code: row.code,
    codeSystem: row.code_system,
    display: row.display,
    valueNumber: row.value_number === null ? null : Number(row.value_number),
    valueUnit: row.value_unit,
    valueText: row.value_text,
    effectiveAt:
      row.effective_at === null ? null : row.effective_at.toISOString(),
    createdAt: row.created_at.toISOString(),
  };
}

function firstRow(rows: ObservationRow[]): ObservationRow {
  const row = rows[0];
  if (row === undefined) {
    throw new Error("Query returned no row");
  }
  return row;
}

export function createObservationsRepository(
  pool: Pool,
): ObservationsRepository {
  return {
    async create(input) {
      const result = await pool.query<ObservationRow>(
        `INSERT INTO observations
           (patient_id, status, code, code_system, display,
            value_number, value_unit, value_text, effective_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING ${COLUMNS}`,
        [
          input.patientId,
          input.status,
          input.code,
          input.codeSystem,
          input.display,
          input.valueNumber,
          input.valueUnit,
          input.valueText,
          input.effectiveAt,
        ],
      );
      return toObservation(firstRow(result.rows));
    },

    async findById(id) {
      const result = await pool.query<ObservationRow>(
        `SELECT ${COLUMNS} FROM observations WHERE id = $1`,
        [id],
      );
      const row = result.rows[0];
      return row === undefined ? null : toObservation(row);
    },

    async listByPatient(patientId) {
      const result = await pool.query<ObservationRow>(
        `SELECT ${COLUMNS} FROM observations
         WHERE patient_id = $1
         ORDER BY id`,
        [patientId],
      );
      return result.rows.map(toObservation);
    },
  };
}
