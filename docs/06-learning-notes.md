# Learning Notes

Version 0.2 | 11 December 2026 | Status: Template (filled in as phases complete)

Part of the Healthcare Integration Platform documentation set. See `00-index-and-roadmap.md` for the index.

Short personal notes on what was learned. Write them in your own words right after finishing the matching sub-phase. They are useful for interviews and for the portfolio summary written in sub-phase 8.5.

## Phase 1: Environment

- What I set up and what went wrong:
- Commands worth remembering:
node -v, npm -v, git --version, psql --version
psql -U postgres -c "CREATE DATABASE hip_dev;"
dcmdump --version

## Phase 3: HL7 FHIR

- What a FHIR resource is, in my own words:
- How a Patient resource differs from my database row:
- What an OperationOutcome is for:
- Mistakes I made and how I fixed them:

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
