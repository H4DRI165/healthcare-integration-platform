# Test Plan and Traceability

Version 0.4 | 12 December 2026 | Status: Approved (results are added as phases complete)

Part of the Healthcare Integration Platform documentation set. See `00-index-and-roadmap.md` for the index.

## 1. Test levels

| Level | Scope | Tool |
|---|---|---|
| Unit | HL7 parser, ACK builder, FHIR validator and converters, DICOM output parser | Vitest |
| Integration | Express routes against a test PostgreSQL database | Vitest and Supertest |
| API manual and regression | Full request collection, including the end-to-end scenario | Postman collection with tests |
| Frontend smoke | Each page loads and shows data | Manual checklist; optional component tests |
| End-to-end scenario | The scenario in `01-charter-and-prd.md` section 2.7, run manually from a clean database | Checklist in `docs/` |

## 2. Test data

Hand-written HL7 messages (valid and invalid), FHIR JSON examples (valid and invalid) and two synthetic DICOM files adjusted with `dcmodify`. All data is synthetic.

## 3. Traceability

Each requirement is linked to a test. The Result column is filled in as phases complete.

| Requirement | Verified by | Result |
|---|---|---|
| FR-01 to FR-05 | Integration tests on `/api/patients`; Postman folder Patients | Passed in Phase 2; FR-04 (delete blocked by observations) verified in Phase 3 |
| FR-10 to FR-16 | Validator unit tests; integration tests on `/fhir`; Postman folder FHIR | Passed in Phase 3 |
| FR-20 to FR-23 | Parser, ACK, handler and route tests; Postman folder HL7 | Passed in Phase 4 |
| FR-30 to FR-34 | DICOM tag parser unit tests with saved `dcm2json` output; upload integration test | Passed in Phase 5: parser, linking, route and integration tests; Postman folder DICOM |
| FR-40, FR-41 | Integration tests checking that each operation writes a log | FR-41 passed in Phase 2. FR-40 passed in Phase 6: see the logging audit below |
| FR-50 to FR-54 | Frontend smoke checklist | Pending |
| NFR-02 | Clean-clone test following the README | Pending |
| NFR-06, NFR-07 | Coverage report and lint output in the final check | Pending |
| End-to-end scenario | End-to-end checklist | Pending |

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
