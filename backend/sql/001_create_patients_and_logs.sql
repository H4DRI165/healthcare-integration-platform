-- Migration 001: patients and integration_logs (docs/03, section 1).

CREATE TABLE patients (
  id          serial PRIMARY KEY,
  mrn         text NOT NULL UNIQUE,
  family_name text NOT NULL,
  given_name  text NOT NULL,
  birth_date  date NOT NULL,
  gender      text NOT NULL
              CHECK (gender IN ('male', 'female', 'other', 'unknown')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  -- The application sets updated_at on every update.
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE integration_logs (
  id          serial PRIMARY KEY,
  source      text NOT NULL,
  action      text NOT NULL,
  status      text NOT NULL CHECK (status IN ('SUCCESS', 'ERROR')),
  -- SET NULL so that deleting a patient is never blocked by old log rows.
  patient_id  integer REFERENCES patients (id) ON DELETE SET NULL,
  message     text,
  raw_payload text,
  created_at  timestamptz NOT NULL DEFAULT now()
);