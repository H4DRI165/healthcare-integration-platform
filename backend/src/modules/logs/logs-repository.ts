import type { Pool } from "../../shared/database.js";
import type {
  LogEntry,
  LogEntryInput,
  LogFilter,
  LogSource,
  LogStatus,
} from "./log.js";

// SQL only. No business rules here (docs/02, section 3).
export interface LogsRepository {
  insert(entry: LogEntryInput): Promise<void>;
  list(filter: LogFilter): Promise<LogEntry[]>;
}

// source has no CHECK constraint. Rows are written only through
// LogsService, which accepts LogSource, so the cast-free typing holds.
type LogRow = {
  id: number;
  source: LogSource;
  action: string;
  status: LogStatus;
  patient_id: number | null;
  message: string | null;
  raw_payload: string | null;
  created_at: Date;
};

function toLogEntry(row: LogRow): LogEntry {
  return {
    id: row.id,
    source: row.source,
    action: row.action,
    status: row.status,
    patientId: row.patient_id,
    message: row.message,
    rawPayload: row.raw_payload,
    createdAt: row.created_at.toISOString(),
  };
}

// PostgreSQL text cannot hold NUL, and a log row must not be lost to it.
function withoutNul(value: string | null): string | null {
  return value === null ? null : value.replaceAll("\u0000", "");
}

export function createLogsRepository(pool: Pool): LogsRepository {
  return {
    async insert(entry) {
      await pool.query(
        `INSERT INTO integration_logs
           (source, action, status, patient_id, message, raw_payload)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          entry.source,
          entry.action,
          entry.status,
          entry.patientId,
          withoutNul(entry.message),
          withoutNul(entry.rawPayload),
        ],
      );
    },

    async list(filter) {
      // Only constant text is joined into the SQL. Values go in as $n.
      const conditions: string[] = [];
      const params: (string | number)[] = [];
      if (filter.source !== undefined) {
        params.push(filter.source);
        conditions.push(`source = $${String(params.length)}`);
      }
      if (filter.status !== undefined) {
        params.push(filter.status);
        conditions.push(`status = $${String(params.length)}`);
      }
      params.push(filter.limit);
      const where =
        conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

      const result = await pool.query<LogRow>(
        `SELECT id, source, action, status, patient_id, message,
                raw_payload, created_at
         FROM integration_logs
         ${where}
         ORDER BY id DESC
         LIMIT $${String(params.length)}`,
        params,
      );
      return result.rows.map(toLogEntry);
    },
  };
}
