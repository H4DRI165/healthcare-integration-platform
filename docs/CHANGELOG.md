# Changelog

All notable changes to the Healthcare Integration Platform are recorded here, one entry per tagged release. The format follows the idea of Keep a Changelog: newest first, grouped as Added, Changed, Fixed.

### Fixed
- Test database guard now compares database names and checks `current_database()` before migrate and truncate.

### Changed
- ADR-014: refresh the dashboard visual design while preserving its routes, API contracts, dependencies and frontend architecture.
- Redesigned the application shell, patient workflows, detail view, imaging, integration logs and HL7 message workbench with shared design tokens and responsive layouts.
- Added client-side patient directory search and accessible form validation descriptions.
- Improved typography, muted-text contrast, control boundaries, focus indicators and touch target sizes across the frontend; kept dark technical editors readable.

## v1.0.0 - 2026-12-15

Phase 8: testing, documentation and release. First complete release: every Must and Should requirement is implemented and tested.

### Added
- `npm run coverage` with `@vitest/coverage-v8` and an 80 percent per-file line threshold on parsers and validators (NFR-06).
- ACK structure and the AE rules for HL7 values in `docs/03` section 3.1.
- Full README with setup, example requests, API summary, screenshots and limitations.
- Learning notes for Phases 1, 4, 5 and 6 and a portfolio summary in `docs/06`.

### Changed
- ADR-011 amended: Vitest and Supertest cover the backend; the frontend is checked with the manual smoke checklist.
- Removed the duplicate Postman Local View YAML files; the JSON collections are the only format. Collection description updated.
- `docs/03` documents migration 004, the log foreign key behavior on patient delete and the exactly-one-value Observation rule.

### Fixed
- Stray duplicated comment in `observation-validator.ts`.
- Lockfiles regenerated so the platform binaries that Vitest needs are listed. A fresh `npm install` could not start `npm test` on Windows.
- README installs with `npm ci`, which keeps the lockfile unchanged.

## v0.7.0 - 2026-12-14

Phase 7: frontend dashboard.

### Added
- Frontend scaffold with routing, API client and health status.
- Patient list with create and edit forms (FR-50).
- ADR-013: dashboard read routes for observations and studies.
- Patient detail page (FR-51).
- Imaging studies page with DICOM upload and metadata view (FR-52).
- Integration log page with source and status filters (FR-53).
- HL7 v2 send page showing the ACK (FR-54).

## v0.6.0 - 2026-12-14

Phase 6: end-to-end integration.

### Added
- End-to-end scenario collection and checklist.
- Logging audit table and architecture flow diagrams.

### Fixed
- Rejected HL7 v2, DICOM and FHIR request bodies now write a log row (FR-40).
- Request errors such as an unknown charset return their 4xx status instead of 500.
- Impossible or vague `effectiveDateTime` values return 400 instead of being stored as a different date.
- `application/fhir+json` and the `+er7` HL7 content types are accepted.
- A NUL character in input no longer causes a 500 or a missing log row.

## v0.5.0 - 2026-12-13

Phase 5: DICOM and DCMTK integration.

### Added
- DICOM module with a DCMTK runner, `dcm2json` tag parser, and imaging study repository and service with MRN linking.
- Migration 003 (imaging_studies) and synthetic CT and MR samples in `samples/dicom/`.
- Shared service composition module (`compose-services.ts`) and route test helper (`test-app.ts`).
- Migration 004 drops the unused `imaging_studies_dicom_patient_id_idx` index.
- `loggedCall` shared log wrapper, `parseId` shared id parser, `test-config` test helper.
- DCMTK error mapper that keeps stderr and paths out of client responses.
- 413 for oversized request bodies.
- `POST /api/dicom/upload`, `GET /api/imaging-studies` and `GET /api/imaging-studies/{id}`, with `DICOM` upload logging and a Postman DICOM folder.

### Changed
- `server.ts`, integration tests and route tests wire services through `compose-services.ts` and `buildTestApp()`.
- `ADT^A08` looks up patients via `findByMrn` instead of `search`.
- `server.ts` listens on `127.0.0.1` only (ADR-010).
- `migrate.ts` needs only `DATABASE_URL`.
- FHIR requests rejected by validation or malformed JSON are logged as `FHIR_REQUEST_REJECTED` (FR-40).
- ADR-005: upload reads `dcm2json`. `DCMTK_PATH`, `UPLOAD_MAX_MB`, `STORAGE_DIR` and `TMP_DIR` are now required config.
- ACK swaps the inbound sender and receiver.
- `AppServices.patientsCore` renamed to `patientsFhir`.
- ESLint forbids type assertions except `as const`.

### Fixed
- Error middleware awaits `logs.record(...)` before sending HTTP error responses.
- DICOM dates that are well formed but impossible (20261340) become null instead of a 500.

## v0.4.0 - 2026-12-12

Phase 4: HL7 v2 integration.

### Added
- HL7 v2 module with a hand-written parser for MSH, PID and PV1, an ACK builder for AA, AE and AR, and an ADT handler for ADT^A04 create and ADT^A08 update.
- `POST /api/hl7/messages` accepting plain text and returning an ACK with HTTP 200, plus one `HL7V2` log row per message.
- Synthetic ADT^A04, ADT^A08 and invalid samples in `samples/hl7/`.
- A 7-request Postman HL7 folder covering create, duplicate, update, unknown MRN, unsupported type, missing PID and log rows.

### Changed
- `AppServices` gained `patientsRaw` so the HL7 module logs its own rows instead of reusing the FHIR logging wrapper.
- `docs/03` records the HL7 log actions (`ADT_A04`, `ADT_A08`, `HL7_PARSE_ERROR`) and the one-row-per-message rule.
- `docs/04` records FR-20 to FR-23 as passed and Phase 4 test results.

### Fixed
- ACK text strips pipe, component, repetition and line-break separators so MSA-3 stays well formed.

## v0.3.0 - 2026-12-11

Phase 3: HL7 FHIR integration.

### Added
- FHIR Patient and Observation types, converters and validators under `backend/src/modules/fhir/`, with unit tests for valid, invalid and multi-value input.
- `POST`, `GET` and `PUT /fhir/Patient` with 201 and Location, OperationOutcome errors, and a searchset Bundle from `GET /fhir/Patient?family=&identifier=`.
- Migration 002 (observations table and patient index) and an observations repository and service.
- `POST /fhir/Observation`, `GET /fhir/Observation/{id}` and `GET /fhir/Observation?patient={id}` with patient existence checks and Bundles.
- FHIR logging wrappers that write one `FHIR` row per success or expected failure, and a 13-request Postman FHIR folder.

### Changed
- Shared positive-id parsing moved to `backend/src/shared/patient-id.ts`.
- `docs/03` now documents FHIR Patient search, Observation search, the PUT 409 case and the observation validation rules.
- `docs/04` records Phase 3 traceability and the 139-test result.
- Known limitation recorded: FHIR requests rejected by route-level validation (HTTP 400) do not write a log row; FR-40 stays open as issue #22.

### Fixed
- `docs/03` now lists 409 for `PUT /fhir/Patient/{id}`.
- `docs/03` no longer claims that `GET /api/patients/{id}` includes observations; the endpoint returns patient fields only.

## v0.2.0 - 2026-12-11

Phase 2: backend and database.

### Added
- Express and TypeScript backend skeleton with strict ESLint and Prettier, and `GET /api/health` that also checks the database.
- PostgreSQL connection through `pg`, required `DATABASE_URL`, a migration runner (`npm run migrate`) and migration 001 (patients, integration_logs).
- Shared error types and error-handling middleware with the standard JSON error body and a safe 500.
- Patients module (route, service, repository) with create, list, get, update and delete, and a unique MRN rule that returns 409.
- Integration log writer and `GET /api/logs` with source, status and limit filters. Patient create, update and delete and unexpected errors are logged with source `API`.
- Vitest and Supertest tests, including integration tests against the `hip_test` database, and the first Postman collection with a Local environment.

### Changed
- `docs/03-data-model-and-api.md`: log source `API` added, `limit` filter added, patient and log JSON shapes documented.
- `docs/05-engineering-guide.md`: ESLint support packages added to the dependency list.

## v0.1.0 - 2026-12-11

Phase 1: environment and project setup.

### Added
- Planning documentation set (`docs/00` to `docs/06`), approved on 11 December 2026.
- Repository scaffold: backend, frontend, samples and postman folders, `.gitignore` and `backend/.env.example`.
- GitHub tracking: eight milestones, labels `must` and `should`, one issue for each Must and Should requirement, and a project board.
- Tool versions recorded in `docs/05-engineering-guide.md`.

### Changed
- Documentation split into separate files from the single Documentation Pack (draft 0.1).
- ADR-011 (Vite, Vitest, Supertest) and ADR-012 (`tsx`, `tsc`) moved from Proposed to Accepted.
- Phase order confirmed: FHIR, then HL7 v2, then DICOM.
- MLLP (FR-24) and DICOM `storescp` (FR-35) kept as Could items after v1.0.
- README notice now states that the application has no authentication and must not be exposed to a network (ADR-010).
