# Learning Notes

Version 0.4 | 15 December 2026 | Status: In progress (Phase 1 and Phase 4 to 7 notes are written in sub-phase 8.5)

Part of the Healthcare Integration Platform documentation set. See `00-index-and-roadmap.md` for the index.

Short personal notes on what was learned. Write them in your own words right after finishing the matching sub-phase. They are useful for interviews and for the portfolio summary written in sub-phase 8.5.

## Phase 1: Environment

- What I set up and what went wrong:
- Commands worth remembering:
node -v, npm -v, git --version, psql --version
psql -U postgres -c "CREATE DATABASE hip_dev;"
dcmdump --version

## Phase 3: HL7 FHIR

- What a FHIR resource is, in my own words: a FHIR resource is one typed JSON
  object that describes a single healthcare concept (a patient, an observation)
  in a standard shape. The `resourceType` field names the type, and the same
  shape is used in both directions: a client sends it and the server returns it.
- How a Patient resource differs from my database row: the database row is flat
  with snake_case columns and one MRN. A FHIR Patient nests data in arrays
  (`identifier`, `name`), uses camelCase, and can carry several identifiers and
  names. My project keeps only the first identifier value (the MRN), the first
  name's family and given components, `gender` and `birthDate`; the rest is
  ignored (ADR-006).
- What an OperationOutcome is for: it is the FHIR resource used to report an
  error. Instead of the project's standard error body, a failed `/fhir` request
  returns an OperationOutcome with `resourceType`, `issue[].severity`,
  `issue[].code` and a human-readable `diagnostics` text, plus HTTP 400.
- Mistakes I made and how I fixed them: I first wrote `subject.reference` as
  `Patient/MRN0001`. The rule in `03-data-model-and-api.md` wants the numeric
  database id (`Patient/1`), because the MRN is only the lookup key from HL7 or
  DICOM. I fixed the sample. I also had to remember that `name.given` is an
  array and that `birthDate` must be the exact `YYYY-MM-DD` string.

## Phase 4: HL7 v2

- How a message is built (segments, fields, components):
- Why ADT^A04 and ADT^A08 are different:
- What an ACK tells the sender:
- Mistakes I made and how I fixed them:

## Phase 5: DICOM and DCMTK

- What a DICOM file contains and how tags work:
- Study, series and instance:
- Why I chose dcmdump text or dcm2json (ADR-005):
- Mistakes I made and how I fixed them:

## Phase 6: Integration

- How the three standards connect through the MRN:
- What real systems do differently (master patient index, security, volumes):
