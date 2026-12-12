-- Migration 004: no query looks studies up by dicom_patient_id, so the index
-- only slows inserts. Add it back if relinking of unlinked studies is built.

DROP INDEX imaging_studies_dicom_patient_id_idx;