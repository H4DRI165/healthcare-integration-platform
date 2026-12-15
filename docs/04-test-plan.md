# Test Plan and Traceability

Version 0.6 | 15 December 2026 | Status: Approved (results are added as phases complete)

Part of the Healthcare Integration Platform documentation set. See `00-index-and-roadmap.md` for the index.

## 1. Test levels

| Level | Scope | Tool |
|---|---|---|
| Unit | HL7 parser, ACK builder, FHIR validator and converters, DICOM output parser | Vitest |
| Route | Express routes with in-memory repositories | Vitest and Supertest |
| Integration | Repositories and API against a test PostgreSQL database | Vitest and Supertest |
| API manual and regression | Request collection in `postman/` | Postman and Newman |
| Frontend smoke | Each page loads and shows data | Manual checklist in `08-frontend-smoke-checklist.md`. No automated frontend tests (ADR-011) |
| End-to-end scenario | The scenario in `01-charter-and-prd.md` section 2.7, from a clean database | `07-end-to-end-checklist.md` and Newman |

## 2. Test data

Hand-written HL7 messages (valid and invalid), FHIR JSON examples and two synthetic DICOM files adjusted with `dcmodify`. All data is synthetic.

## 3. Traceability

Each requirement is linked to a test. The Result column is filled in as phases complete. Test files are in `backend/tests/`.

| Requirement | Verified by | Result |
|---|---|---|
| FR-01 to FR-05 | `patient-validation`, `patients-route`, `integration/patients-repository`, `integration/patients-api`; Postman folder Patients | Passed in Phase 2; FR-04 (delete blocked) verified in Phase 3 |
| FR-10 to FR-16 | `fhir-patient`, `fhir-patient-route`, `fhir-observation`, `fhir-observation-route`, `error-paths`, `integration/observations-repository`; Postman folder FHIR | Passed in Phase 3; date and content type fixes passed in Phase 6 |
| FR-20 to FR-23 | `hl7-parser`, `hl7-ack`, `hl7-adt-handler`, `hl7-route`, `error-paths`; Postman folder HL7 | Passed in Phase 4; content type fix passed in Phase 6 |
| FR-30 to FR-34 | `dcmtk-runner`, `dcmtk-error-mapper`, `dicom-tag-parser`, `imaging-studies-service`, `dicom-route`, `integration/imaging-studies-repository`, `integration/dicom-api`; Postman folder DICOM | Passed in Phase 5 |
| FR-40 | `fhir-logging`, `hl7-route`, `dicom-route`, `integration-logging`, `integration/nul-character` | Passed in Phase 6: see the logging audit below |
| FR-41 | `log-validation`, `logs-route`, `integration/logs-repository`; Postman folder Logs | Passed in Phase 2 |
| FR-50 to FR-54 | `08-frontend-smoke-checklist.md`; `dashboard-routes` for the ADR-013 routes | Passed in Phase 7 |
| NFR-02 | Clean-clone test following the README | Passed in Phase 8: setup and run in under 10 minutes on a fresh clone and fresh databases |
| NFR-06 | `npm run coverage` in `backend/`: 80 percent line threshold per file on parsers and validators | Passed in Phase 8: overall 97.6 percent, lowest file 94.6 percent |
| NFR-07 | `npm run lint` and `npm run typecheck` in `backend/` and `frontend/` | Passed in Phase 8 |
| End-to-end scenario | `07-end-to-end-checklist.md`; `postman/e2e-scenario.postman_collection.json` | Passed in Phase 6 through the API; dashboard view passed in Phase 7 |

### Logging audit (sub-phase 6.3)

| Operation | Outcome | Log row |
|---|---|---|
| HL7 v2 message | AA or AE | `HL7V2` `ADT_A04` or `ADT_A08` |
| HL7 v2 message | AR | `HL7V2` `HL7_PARSE_ERROR` |
| HL7 v2 message | Body rejected (400, 413, 415) | `HL7V2` `HL7_REQUEST_REJECTED` |
| FHIR operation | Success, or service failure (404, 409) | `FHIR` with the operation's action |
| FHIR request | Rejected (400, 404 route, 413, 415) | `FHIR` `FHIR_REQUEST_REJECTED` |
| DICOM upload | Success, any known failure, or rejected body | `DICOM` `STUDY_UPLOAD` |
| Any of the above | Unexpected error | `API` `UNEXPECTED_ERROR` |

Not logged by design: patient reads and validation failures on `/api/patients`, imaging study reads, log reads and the health check.

## 4. Entry and exit rules

A phase's tests are written alongside the code. A phase is complete only when its tests pass and its exit gate in `00-index-and-roadmap.md` is met.

## 5. Test results log

| Date | Phase | Suite | Passed | Failed | Notes |
|---|---|---|---|---|---|
| 2026-12-11 | Phase 2 | Vitest unit and integration, Postman Health, Patients and Logs folders | Phase 2 suites passed | 0 | Integration tests run against the `hip_test` database; Postman run all green |
| 2026-12-11 | Phase 3 | Vitest unit and integration, Postman Health, Patients, FHIR and Logs folders | 139 tests in 17 files | 0 | Migration 002 applied to `hip_dev` and `hip_test`; Newman ran 33 requests with 33 passing assertions |
| 2026-12-12 | Phase 2 and 3 closeout | Vitest, lint, typecheck, Prettier | 139 tests in 17 files | 0 | Full suite re-run after the Prettier line-ending setting; lint, typecheck and format check pass |
| 2026-12-12 | Phase 4 | Vitest unit, route and integration; Postman HL7 and whole collection | 173 tests in 21 files | 0 | Newman ran 40 requests with 40 passing assertions, including the 7-request HL7 folder |
| 2026-12-13 | Phase 5 | Vitest unit, route and integration; lint, typecheck, Prettier; Postman whole collection | All Vitest files; 49 Newman requests | 0 | Includes the 9-request DICOM folder |
| 2026-12-14 | Phase 6 | Vitest, lint, typecheck, Prettier; end-to-end Newman collection | All Vitest files and scenario requests | 0 | Scenario run from a clean database |
| 2026-12-14 | Phase 7 | Frontend smoke checklist | 12 checks | 0 | Manual run in the browser |
| 2026-12-15 | Phase 8.1 | Vitest with coverage, lint, typecheck, Prettier | All Vitest files | 0 | Coverage 97.6 percent lines overall; lowest measured file 94.6 percent |
| 2026-12-15 | Phase 8.2 | Newman, main Postman collection | All requests | 0 | After removing the Local View YAML copy |
| 2026-12-15 | Phase 8.6 | Clean-clone test following the README | All steps | 0 | Under 10 minutes. First attempt failed: `npm install` rewrote the lockfile and dropped the Vitest platform binaries. README now uses `npm ci` |