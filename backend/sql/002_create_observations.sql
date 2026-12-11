-- Migration 002: observations (docs/03, section 1).

CREATE TABLE observations (
  id           serial PRIMARY KEY,
  patient_id   integer NOT NULL REFERENCES patients (id),
  status       text NOT NULL,
  code         text NOT NULL,
  code_system  text NOT NULL,
  display      text,
  value_number numeric,
  value_unit   text,
  value_text   text,
  effective_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- Every Observation search filters by patient (docs/03, section 2).
CREATE INDEX observations_patient_id_idx ON observations (patient_id);
