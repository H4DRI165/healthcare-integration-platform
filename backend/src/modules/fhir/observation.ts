// One clinical measurement. value_number and value_text are exclusive: the
// validator fills exactly one of them (docs/03, section 3.2).
export interface ObservationInput {
  patientId: number;
  status: string;
  code: string;
  codeSystem: string;
  display: string | null;
  valueNumber: number | null;
  valueUnit: string | null;
  valueText: string | null;
  effectiveAt: string | null; // ISO 8601
}

export interface Observation extends ObservationInput {
  id: number;
  createdAt: string; // ISO 8601
}
