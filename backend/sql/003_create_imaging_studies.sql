-- Migration 003: imaging studies (docs/03, section 1).

CREATE TABLE imaging_studies (
  id                 serial PRIMARY KEY,
  -- Null when the DICOM PatientID matched no patient MRN (FR-32). The null is
  -- the unlinked flag.
  patient_id         integer REFERENCES patients (id),
  dicom_patient_id   text,
  study_instance_uid text NOT NULL UNIQUE,
  study_date         date,
  modality           text,
  study_description  text,
  file_name          text,
  metadata           jsonb,
  created_at         timestamptz NOT NULL DEFAULT now()
);

-- A patient detail page lists that patient's studies (FR-51).
CREATE INDEX imaging_studies_patient_id_idx ON imaging_studies (patient_id);

-- Uploads look up an existing study by its DICOM PatientID before linking.
CREATE INDEX imaging_studies_dicom_patient_id_idx
  ON imaging_studies (dicom_patient_id);
