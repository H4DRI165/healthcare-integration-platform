export const LOG_SOURCES = ["API", "FHIR", "HL7V2", "DICOM"] as const;
export type LogSource = (typeof LOG_SOURCES)[number];

export const LOG_STATUSES = ["SUCCESS", "ERROR"] as const;
export type LogStatus = (typeof LOG_STATUSES)[number];

// What a caller writes. The database adds id and created_at.
export interface LogEntryInput {
  source: LogSource;
  action: string;
  status: LogStatus;
  patientId: number | null;
  message: string | null;
  rawPayload: string | null;
}

export interface LogEntry extends LogEntryInput {
  id: number;
  createdAt: string; // ISO 8601
}

export interface LogFilter {
  source?: LogSource;
  status?: LogStatus;
  limit: number;
}
