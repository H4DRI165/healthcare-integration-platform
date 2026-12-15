# Documentation Index, Roadmap and Progress Tracker

Version 0.14 | 15 December 2026 | Current phase: Phase 8 done, v1.0.0 released

## 1. Document index

| File | Contains |
|---|---|
| `00-index-and-roadmap.md` | This file: index, roadmap, risk register, progress log, approval log |
| `01-charter-and-prd.md` | Charter, requirements, end-to-end scenario, glossary |
| `02-architecture.md` | System context, modules, flows, ADRs, security notes |
| `03-data-model-and-api.md` | Tables, endpoints, field mappings |
| `04-test-plan.md` | Test levels, traceability matrix, results |
| `05-engineering-guide.md` | SDLC process, environment, Git workflow, conventions, dependencies, definition of done |
| `06-learning-notes.md` | What was learned about each standard |
| `07-end-to-end-checklist.md` | Manual checklist for the end-to-end scenario |
| `08-frontend-smoke-checklist.md` | Manual smoke checks for the dashboard |
| `CHANGELOG.md` | One entry per tagged release |

The root `README.md` is separate. It is a stub in Phase 1 and written in full in Phase 8.

## 2. How to use this tracker

**Status values.** Not started, In progress, Blocked, Done.

**Difficulty values.** Easy (follow instructions, little new theory), Medium (new concept plus some debugging), Hard (new concept, unfamiliar tooling and likely troubleshooting).

**Effort estimates.** Hours are rough estimates for one part-time learner who is new to healthcare standards. They are corrected with actuals in the progress log.

**Rules.**

1. A phase starts only after the author writes approval, for example "start Phase 2".
2. Sub-phases are done in order unless a note says otherwise.
3. A sub-phase is Done only when its "done when" condition is true and the definition of done in `05-engineering-guide.md` is met.
4. When a phase finishes, the author reviews its exit gate, approves, and the phase is tagged in Git.
5. If a sub-phase turns out to be harder than rated, change the rating and note it in the progress log. Do not skip it.

In GitHub the same information is kept as a Project board (one card per sub-phase) and a Milestone per phase.

## 3. Milestone overview

| Phase | Milestone | Difficulty | Sub-phases | Estimated hours | Git tag | Status |
|---|---|---|---|---|---|---|
| 0 | Planning and documentation | Easy | 4 | 4 to 8 | none | Done |
| 1 | Environment and project setup | Easy | 4 | 3 to 6 | `v0.1.0` | Done |
| 2 | Backend and database | Medium | 6 | 10 to 16 | `v0.2.0` | Done |
| 3 | HL7 FHIR integration | Medium | 7 | 12 to 18 | `v0.3.0` | Done |
| 4 | HL7 v2 integration | Medium | 6 | 10 to 16 | `v0.4.0` | Done |
| 5 | DICOM and DCMTK integration | Hard | 7 | 14 to 22 | `v0.5.0` | Done |
| 6 | End-to-end integration | Medium | 5 | 6 to 10 | `v0.6.0` | Done |
| 7 | Frontend dashboard | Medium | 7 | 14 to 22 | `v0.7.0` | Done |
| 8 | Testing, documentation and release | Medium | 7 | 10 to 16 | `v1.0.0` | Done |

Total estimate: about 83 to 134 hours. Order of phases 3, 4 and 5 is approved as FHIR, then HL7 v2, then DICOM.

## 4. Detailed milestones

### Phase 0: Planning and documentation (Done)

| ID | Sub-phase | Difficulty | Status | Done when |
|---|---|---|---|---|
| 0.1 | Project summary written | Easy | Done | Summary exists |
| 0.2 | Documentation set written and reviewed | Easy | Done | Reviewed by the author |
| 0.3 | Roadmap and tracker written | Easy | Done | Reviewed by the author |
| 0.4 | Final sign-off and docs split | Easy | Done | Approved on 11 December 2026 |

### Phase 1: Environment and project setup

Goal: a working toolchain and an empty but well-organized repository. Requirements covered: NFR-01, NFR-08 (groundwork). Documents updated: `05-engineering-guide.md`, README stub. Main risk: R-02.

| ID | Sub-phase | Difficulty | Status | Done when |
|---|---|---|---|---|
| 1.1 | Install and verify Node.js LTS, npm, Git, PostgreSQL, VS Code, Postman | Easy | Done | `node -v`, `npm -v`, `git --version` and `psql --version` print versions; a test database can be created |
| 1.2 | Install DCMTK and add it to PATH | Medium | Done | `dcmdump --version` runs in a new terminal; `DCMTK_PATH` approach noted |
| 1.3 | Create the repository and folder scaffold (author creates the GitHub repo) | Easy | Done | Repo cloned; folders, `.gitignore`, `.env.example`, README stub and `docs/` committed to `main` |
| 1.4 | Set up tracking: GitHub Issues per requirement, Milestones, Project board | Easy | Done | Issues exist for all Must and Should requirements and are on the board |

Exit gate: all four sub-phases Done, versions recorded in `05-engineering-guide.md`, tag `v0.1.0`.

### Phase 2: Backend and database

Goal: a running Express and TypeScript API with PostgreSQL and complete patient CRUD. Requirements covered: FR-01 to FR-05, FR-40, FR-41 (writer and reader), NFR-05, NFR-07, NFR-08.

| ID | Sub-phase | Difficulty | Status | Done when |
|---|---|---|---|---|
| 2.1 | Express and TypeScript skeleton, lint and format setup, health endpoint | Easy | Done | `GET /api/health` returns 200; lint and build pass |
| 2.2 | PostgreSQL connection, environment config, migration 001 (patients, integration_logs) | Medium | Done | Tables exist; the health endpoint also checks the database |
| 2.3 | Shared error types and error-handling middleware | Medium | Done | Known errors return the standard JSON error body; unknown errors return a safe 500 |
| 2.4 | Patients module (route, service, repository): create, list, get, update, delete | Medium | Done | All patient endpoints work in Postman; duplicate MRN gives 409 |
| 2.5 | Integration log writer and `GET /api/logs` with filters | Easy | Done | Patient operations write log rows; the log endpoint filters by source and status |
| 2.6 | Test setup (Vitest, Supertest, test database) and first Postman collection | Medium | Done | Integration tests for patients pass; Postman Patients folder passes |
Exit gate: FR-01 to FR-05 verified by tests; tag `v0.2.0`.

### Phase 3: HL7 FHIR integration

Goal: Patient and Observation resources can be created, read and updated through FHIR-style endpoints. Requirements covered: FR-10 to FR-16.

| ID | Sub-phase | Difficulty | Status | Done when |
|---|---|---|---|---|
| 3.1 | Learn FHIR basics; write sample Patient and Observation JSON | Easy | Done | Sample files in `samples/fhir/`; learning note written |
| 3.2 | Patient validator and converter | Medium | Done | Unit tests pass for valid and invalid resources |
| 3.3 | `POST`, `GET`, `PUT /fhir/Patient` with OperationOutcome errors and Location header | Medium | Done | FR-10 to FR-12, FR-16 pass |
| 3.4 | Patient search by family name and identifier, returned as a Bundle | Medium | Done | FR-13 passes (Should) |
| 3.5 | Migration 002 (observations); Observation validator and converter | Medium | Done | Unit tests pass; table exists |
| 3.6 | `POST`, `GET /fhir/Observation` and search by patient | Medium | Done | FR-14 and FR-15 pass; unknown patient gives 404 |
| 3.7 | Logging on all FHIR paths, Postman FHIR folder, test review | Easy | Done | Every FHIR operation writes a log row; Postman FHIR folder passes |

Exit gate: FR-10 to FR-16 verified; tag `v0.3.0`.

### Phase 4: HL7 v2 integration

Goal: ADT^A04 and ADT^A08 messages create and update patients, and the sender receives an ACK. Requirements covered: FR-20 to FR-23. MLLP (FR-24) is not in this phase.

| ID | Sub-phase | Difficulty | Status | Done when |
|---|---|---|---|---|
| 4.1 | Learn HL7 v2 structure; write sample messages | Easy | Done | Valid and invalid samples in `samples/hl7/`; learning note written |
| 4.2 | Hand-written parser for MSH, PID and PV1 | Medium | Done | Unit tests pass, including a message with line feeds instead of carriage returns |
| 4.3 | ACK builder (AA, AE, AR) | Easy | Done | Unit tests confirm correct MSA fields and echoed control id |
| 4.4 | ADT handler: A04 creates, A08 updates, through the patients service | Medium | Done | Duplicate A04 gives AE; A08 for an unknown MRN gives AE |
| 4.5 | `POST /api/hl7/messages` endpoint with logging | Easy | Done | Postman sends text and receives an ACK; every message is logged |
| 4.6 | Negative tests and Postman HL7 folder | Medium | Done | Unparseable and unsupported messages give AR; folder passes |

Exit gate: FR-20 to FR-23 verified; tag `v0.4.0`.

### Phase 5: DICOM and DCMTK integration

Goal: upload a DICOM file, read its metadata with DCMTK, store it and link it to a patient. Hard, because it involves unfamiliar tools, external programs and Windows path issues. Requirements covered: FR-30 to FR-34. Main risks: R-02, R-03, R-04.

| ID | Sub-phase | Difficulty | Status | Done when |
|---|---|---|---|---|
| 5.1 | Learn DICOM basics; obtain public sample files; inspect with `dcmdump` | Medium | Done | Author can explain tags, study, series and instance; sample files in `samples/dicom/` |
| 5.2 | Check the files for real patient data, set a synthetic PatientID with `dcmodify` | Medium | Done | Samples contain only synthetic patient data and a PatientID matching a test MRN |
| 5.3 | Decide ADR-005 output format (`dcmdump` text or `dcm2json`) after trying both | Medium | Done | Decision recorded with reasons |
| 5.4 | DCMTK runner using `execFile`: timeout, error handling, missing-tool message | Hard | Done | A unit-tested runner returns output or a clear error; no shell is used |
| 5.5 | Tag parser with saved-output fixtures | Hard | Done | Tests pass for every tag in `03-data-model-and-api.md` section 3.3 and for missing tags |
| 5.6 | Migration 003 (imaging_studies), study service, MRN linking | Medium | Done | A matching MRN links the study; no match stores it unlinked and flagged |
| 5.7 | Upload endpoint (multer, size limit, `DICM` check, temp file handling), list and get endpoints, logging | Hard | Done | FR-30 to FR-34 pass; invalid files give a clear 400 or 422 |

Exit gate: FR-30 to FR-34 verified; tag `v0.5.0`.

### Phase 6: End-to-end integration

Goal: the full scenario in `01-charter-and-prd.md` section 2.7 runs from a clean database. Requirements covered: FR-40, FR-41 completeness, the end-to-end scenario.

| ID | Sub-phase | Difficulty | Status | Done when |
|---|---|---|---|---|
| 6.1 | Write the scenario as a numbered manual checklist and a Postman folder | Easy | Done | Checklist and folder exist |
| 6.2 | Run the scenario from a clean database and fix gaps | Medium | Done | Steps 1 to 6 pass |
| 6.3 | Audit logging: every success and failure path writes a log row | Medium | Done | A table of paths against log rows shows no gaps |
| 6.4 | Error-path review, including the duplicate MRN case in step 7 | Medium | Done | Step 7 gives AE and a logged error |
| 6.5 | Update the architecture flow diagrams and the traceability matrix | Easy | Done | Documents match the working system |

Exit gate: scenario passes end to end; tag `v0.6.0`.

### Phase 7: Frontend dashboard

Goal: a simple React dashboard that exposes the working backend. Requirements covered: FR-50 to FR-54.

| ID | Sub-phase | Difficulty | Status | Done when |
|---|---|---|---|---|
| 7.1 | Vite, React, TypeScript scaffold, router and API client; CORS configured | Easy | Done | An empty page loads and calls the health endpoint |
| 7.2 | Patient list with create and edit forms | Medium | Done | FR-50 works against the real API with error messages shown |
| 7.3 | Patient detail page with observations and studies | Medium | Done | FR-51 shows linked data |
| 7.4 | Imaging studies page with DICOM upload and metadata view | Medium | Done | FR-52 works; upload errors are readable |
| 7.5 | Integration log page with filters | Easy | Done | FR-53 filters by source and status |
| 7.6 | HL7 message send page showing the ACK | Easy | Done | FR-54 (Should) works |
| 7.7 | Loading and error states, smoke checklist, screenshots | Easy | Done | Smoke checklist passes; screenshots saved for the README |

Exit gate: FR-50 to FR-54 verified; tag `v0.7.0`.

### Phase 8: Testing, documentation and release

Goal: a clean, documented, portfolio-ready release. Requirements covered: NFR-02, NFR-06, NFR-07, success criteria 1 to 4.

| ID | Sub-phase | Difficulty | Status | Done when |
|---|---|---|---|---|
| 8.1 | Coverage and lint pass; add missing tests | Medium | Done | Parsers and validators at 80 percent or more; lint clean |
| 8.2 | Export and tidy the Postman collection and environment | Easy | Done | Files saved in `postman/` and run with no manual edits |
| 8.3 | Finalize all `docs/` files; update traceability with real results | Medium | Done | No document describes something that no longer exists |
| 8.4 | Write the full README with screenshots, setup, limitations and the educational-use notice | Medium | Done |
| 8.5 | Finish learning notes and write a short portfolio summary | Easy | Done |
| 8.6 | Clean-clone test: follow the README from scratch on a fresh folder and database | Medium | Done | Setup works in 30 minutes or less (NFR-02) |
| 8.7 | Tag `v1.0.0`, update the changelog, tidy the GitHub repository | Easy | Done |

Exit gate: all success criteria in `01-charter-and-prd.md` are met.

### After 1.0 (optional)

| ID | Item | Difficulty | Requirement |
|---|---|---|---|
| X.1 | Receive HL7 v2 over MLLP on a TCP port | Hard | FR-24 |
| X.2 | Receive DICOM using `storescp` | Hard | FR-35 |

## 5. Risk register

| ID | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R-01 | Scope grows beyond a learning project | Medium | High | Non-goals list, Could items after 1.0, ADR for every addition |
| R-02 | DCMTK installation or PATH problems on Windows | Medium | Medium | Verify in Phase 1; `DCMTK_PATH` configuration; documented install steps |
| R-03 | DICOM sample files contain real patient data | Low | High | Use only known public test sets; inspect with `dcmdump`; anonymize with `dcmodify` |
| R-04 | Parsing `dcmdump` text is fragile | Medium | Medium | Save sample outputs as test fixtures; evaluate `dcm2json` (ADR-005) |
| R-05 | HL7 v2 variations break the hand-written parser | Medium | Low | Support only the documented messages; return AR for anything else |
| R-06 | Frustration from three standards at once | Medium | Medium | Strict phase gating; one standard at a time; working increments |
| R-07 | Loss of work or environment | Low | Medium | Frequent commits and pushes; `.env.example` and README setup steps |
| R-08 | Misleading claims about compliance in the portfolio | Low | Medium | README states plainly that the project is educational and not compliant with any regulation |

## 6. Progress log

One row is added at the end of each working session. Record hours spent, what was finished, what blocked progress, and any change to estimates.

| Date | Phase and sub-phase | Hours | Done | Blockers and notes | Rating or estimate changes |
|---|---|---|---|---|---|
| 2026-12-10 | 0.1 to 0.3 | | Summary, documentation and tracker drafted | | None |
| 2026-12-11 | 0.4 | | Plan approved, docs split into files | | None |
| 2026-12-11 | 1.1 | | Node, npm, Git, VS Code, PostgreSQL and Postman installed and verified; database `hip_dev` created | None | None |
| 2026-12-11 | 1.2 | | DCMTK 3.7.1 installed and on PATH; `dcmdump` and `dcmodify` run | None; `DCMTK_PATH` not needed on this machine | None |
| 2026-12-11 | 1.3 | | Folder scaffold, `.gitignore`, `backend/.env.example` and README notice committed to `main`; Postman metadata folder removed from tracking | None | None |
| 2026-12-11 | 1.4 | | 8 milestones, 2 labels and 28 issues (all Must and Should requirements) created and added to the project board | The first count check showed 1 because of a PowerShell JSON pipeline quirk; the real count is 28 | None |
| 2026-12-11 | 2.1 | | Express and TypeScript skeleton, strict ESLint and Prettier, Vitest and Supertest installed early, `GET /api/health` returns 200 | None | None |
| 2026-12-11 | 2.2 | | PostgreSQL pool, required `DATABASE_URL`, migration runner (`npm run migrate`), migration 001 applied; health endpoint checks the database | None | None |
| 2026-12-11 | 2.3 | | Shared error types, not-found and error-handling middleware, standard JSON error body, safe 500 | Writing unexpected errors to the integration log is deferred to 2.5, because the log writer does not exist yet | None |
| 2026-12-11 | 2.4 | | Patients module (route, service, repository), five endpoints, input validation, tests with an in-memory repository; Postman run passed | SQL is verified only through Postman until 2.6; the delete block for patients with observations or studies cannot be tested until Phase 3 | None |
| 2026-12-11 | 2.5 | | Integration log writer, `GET /api/logs` with source, status and limit filters, API logging of patient create, update and delete and of unexpected errors; Postman run passed | Log rows for failures and deletes have a null patient id because of the foreign key | None |
| 2026-12-11 | 2.6 | | Test database `hip_test` with a guard against non-test databases, global migration setup, integration tests for the patients repository, logs repository and API over real SQL, first Postman collection and Local environment in `postman/` | The delete block for patients with observations or studies is still untested until Phase 3 | None |
| 2026-12-11 | 3.1 | | FHIR basics learned; valid Patient, quantity Observation and text Observation samples written in `samples/fhir/`; Phase 3 learning note written | Gap noted: the rule for `subject.reference` needs the numeric patient id, not the MRN, so the sample uses `Patient/1` after a clean-database create | None |
| 2026-12-11 | 3.2 | | FHIR Patient interfaces, `toFhirPatient` converter and `parseFhirPatient` validator with tests for valid, invalid and multiple-identifier/name input; the shared date check was exported from the patients validator | The validator collects all issues; turning them into an OperationOutcome is 3.3 | None |
| 2026-12-11 | 3.3 | | `POST`, `GET` and `PUT /fhir/Patient` with 201 and Location, 404 on unknown id, OperationOutcome for every `/fhir` error (including malformed JSON and safe 500), shared `parsePatientId`, raw `patientsCore` service for integration modules, route tests | A FHIR PUT can return 409 on a duplicate MRN, so `docs/03` was corrected; Postman FHIR requests are still 3.7 | None |
| 2026-12-11 | 3.4 | | Patient search repository and service, `GET /fhir/Patient?family=&identifier=` returning a searchset Bundle, case-insensitive exact family match, AND combination, repeated-parameter rejection; route and PostgreSQL tests | No filters returns every patient, which is safe for this local dataset | None |
| 2026-12-11 | 3.5 | | Migration 002 (observations table and patient index) applied to `hip_dev` and `hip_test`; FHIR Observation types, `parseFhirObservation` validator and `toFhirObservation` converter; quantity, text, effectiveDateTime and invalid-input tests | `value_number` comes back from pg as a string and is converted in the repository; error details reuse the same field issues as Patient | None |
| 2026-12-11 | 3.6 | | Observations repository and service (patient existence checked through the patients service), `POST /fhir/Observation`, `GET /fhir/Observation/{id}` and `GET /fhir/Observation?patient=`, shared generic searchset Bundle, route and PostgreSQL tests; FR-04 delete block now tested with a real observation | `GET /fhir/Observation` without `patient` returns 400; a repeated parameter is rejected | None |
| 2026-12-11 | 3.7 | | FHIR logging wrappers for patients and observations (one row per operation, source `FHIR`, patient id where known), 13-request Postman FHIR folder, tests reviewed; lint, typecheck and 139 tests pass; Newman run of the whole collection passed 33 of 33 assertions | Logs folder test 1 was order-dependent and had to check descending ids instead of the last API delete; route-level validation failures are not logged, as in Phase 2 | None |
| 2026-12-12 | 2 closeout | | Audited Phase 2 against the code and tests; closed FR-01 to FR-05 and FR-41 with PR and test proof; moved FR-40 (#22) to Phase 6 because validation 400s are not logged and the HL7 v2 and DICOM paths do not exist yet | The Phase 2 milestone had been closed while all seven requirement issues were still open | None |
| 2026-12-12 | 3 closeout | | Audited Phase 3 against the code and tests; added the Prettier line-ending setting, the `v0.3.0` changelog entry, the Phase 3 exit approval and the corrected patient response and FHIR logging text; lint, typecheck, 139 tests in 17 files and format check pass | `v0.3.0` was tagged before the changelog entry, so the entry is in a later commit and the tag does not contain it | None |
| 2026-12-12 | 4.1 | | Valid ADT^A04 and ADT^A08 messages and invalid missing-PID and unsupported-type samples written in `samples/hl7/`; learning note left for the author | Sub-phase stays In progress until the author writes the Phase 4 learning note | None |
| 2026-12-12 | 4.2 | | Hand-written parser for MSH, PID and PV1, accepting CR, LF and CRLF; raw PID-7 and PID-8 values kept for the handler; 10 parser tests, full suite 149 tests in 18 files | The parser is structural only, so value errors become ACK AE in the handler, not AR | None |
| 2026-12-12 | 4.3 | | ACK builder for AA, AE and AR with echoed MSA-2 control id, trigger event in MSH-9, timestamped ACK id and separator cleanup; 6 ACK tests, full suite 155 tests in 19 files | ACK control ids use a process-local counter; uniqueness across restarts is not required for this local project | None |
| 2026-12-12 | 4.4 | | ADT handler: A04 creates through the patients service, A08 updates by MRN, date and sex conversion, duplicate A04 and unknown A08 give AE, unsupported types give AR; 9 handler tests, full suite 164 tests in 20 files | The handler looks up A08 by MRN and then updates by id; there is no visit table, so PV1-2 is for logging only | None |
| 2026-12-12 | 4.5 | | `POST /api/hl7/messages` with text/plain parsing, AA/AE/AR ACK replies and one HL7V2 log row per message; added a raw patients service so HL7 does not reuse the FHIR logging wrapper; 8 route tests, full suite 172 tests in 21 files | A non-text body is treated as an empty message and gives AR; unexpected errors still use the standard 500 handler | None |
| 2026-12-12 | 4.6 | | Negative route test for an empty body; 7-request Postman HL7 folder covering A04, duplicate, A08, unknown A08, unsupported type, missing PID and HL7 log rows; full suite 173 tests in 21 files; Newman ran 40 requests with 40 passing assertions | The HL7 folder uses a timestamped MRN and leaves synthetic rows in `hip_dev`; sub-phase 4.1 stays In progress until the author writes the Phase 4 learning note | None |
| 2026-12-12 | 4 closeout | | Exit gate checked: FR-20 to FR-23 verified by parser, ACK, handler, route tests and Postman; `v0.4.0` changelog and traceability updated; 173 tests and Newman 40 of 40 pass | Phase 4 stays In progress and is not tagged until the author writes the Phase 4 learning note in `docs/06` (sub-phase 4.1) | None |
| 2026-12-12 | 4 approval | | Author approved the Phase 4 exit gate and chose to defer the Phase 4 learning note to sub-phase 8.5; approval recorded, tag and issue closure follow | Exception: the `docs/06` Phase 4 section stays blank until 8.5, so 4.1 is Done by author decision rather than its written-note condition | None |
| 2026-12-12 | 5.1 | | Two DICOM files in `samples/dicom/` (CT head and MR brain) inspected with `dcmdump` and `dcm2json`; both are valid file-format files with the `DICM` marker at byte 128 and all eight tags required by `docs/03` section 3.3 | The files are hand-built synthetic samples rather than downloads from a public test set, which removes the real-patient-data risk in R-03 but differs from the "public sample files" wording in `docs/02`; the Phase 5 learning note is deferred to 8.5 like Phase 4 | None |
| 2026-12-12 | 5.2 | | `dcmodify` set PatientID to `MRN0001` (CT) and `MRN0002` (MR) matching the end-to-end scenario MRNs; PatientName stays `SYNTHETIC^PATIENT`; all eight tags and the `DICM` marker re-checked after the change | `MRN0002` has no patient row yet, so that file is the unlinked-study case for 5.6 | None |
| 2026-12-12 | 5.3 | | Both tools run on the samples and on a copy with StudyDescription `A#B]C\D`; `dcmdump` printed that value raw and unescapable while `dcm2json` returned a correct two-item `Value` array. ADR-005 amended: read `dcm2json`, size `maxBuffer` from `UPLOAD_MAX_MB`, extract only the eight mapped tags | The pixel data is base64 in the JSON, so a full 50 MB file produces a much larger output; the buffer derivation and tag filtering are the mitigation, and both are recorded in ADR-005 | None |
| 2026-12-12 | 5.4 | | `dcmtk-runner` module: `dcm2json` through `execFile` with the file path as one argument, `DCMTK_PATH` support with a PATH fallback, 10 second timeout, and separate errors for missing tool, timeout, oversized output and non-zero exit; `maxBuffer` derived from `UPLOAD_MAX_MB` at 4/3 plus 1 MB. `Config` now reads `DCMTK_PATH`, `UPLOAD_MAX_MB`, `STORAGE_DIR` and `TMP_DIR` | Config gained four required variables, so nine existing test files needed the new fields; the real-`dcm2json` test needs DCMTK installed, which the project already requires (NFR-01) | None |
| 2026-12-12 | 5.5 | | `dicom-tag-parser` maps the eight tags in `docs/03` section 3.3 to typed fields plus raw metadata; three saved `dcm2json` fixtures (CT, MR, and one with delimiters in StudyDescription); `UnprocessableError` (422) added for output that is not DICOM or lacks the Study Instance UID; 12 parser tests, full suite 198 tests in 23 files | dcm2json writes PN values as objects with an `Alphabetic` key and IS/DS values as JSON numbers, so the value reader handles both; a malformed DA becomes null while the raw value stays in metadata | None |
| 2026-12-12 | 5.6 | | Migration 003 (`imaging_studies` with a UNIQUE Study Instance UID, an FK to patients and two indexes) applied to `hip_dev` and by the test setup to `hip_test`; imaging studies module (types, repository, service) links by MRN through a new `findByMrn` on the patients module and stores a null `patient_id` when nothing matches; duplicate Study Instance UID gives 409; 6 service tests and 5 PostgreSQL tests including the patient delete block, full suite 209 tests in 25 files | The unlinked flag is the null `patient_id`, so no extra column was added to the table in `docs/03`; a `dicom_patient_id` index was added because uploads look studies up by that value | None |
| 2026-12-13 | 5.7 and Phase 5 closeout | | `POST /api/dicom/upload`, imaging study list and get, upload logging, route and PostgreSQL tests, Postman DICOM folder; format, lint, typecheck, tests and Newman pass | Migration 004 dropped the unused `dicom_patient_id` index; 413 on `/fhir` and HL7 is still not logged (Phase 6) | None |
| 2026-12-14 | 6.1 to 6.5 | | End-to-end scenario passes from a clean database; rejected requests, date validation, content types and NUL input fixed; architecture and traceability updated | Scenario step 6 is verified through the API until the dashboard exists | None |
| 2026-12-14 | 7.1 to 7.7 | | React dashboard for patients, imaging, log and HL7 send; two dashboard read routes (ADR-013); 12 smoke checks passed | The frontend has no automated tests | None |
| 2026-12-15 | 8.1 | | `@vitest/coverage-v8` added and `npm run coverage` configured with an 80 percent per-file line threshold on parsers and validators; overall 97.6 percent lines, lowest file 94.6 percent; lint, typecheck, format check and tests pass | None | None |
| 2026-12-15 | 8.2 | | Postman collection description updated; duplicate Local View YAML files, empty `collections`, `flows` and `mocks` folders removed; Newman passes | JSON is the only Postman format kept | None |
| 2026-12-15 | 8.3 | | Docs audited against the code: ACK structure, AE rules, migration 004 and log foreign key behavior added to `docs/03`; ADR-011 amended (no frontend tests); traceability and results updated | Frontend has no automated tests, recorded in ADR-011 | None |
| 2026-12-15 | 8.4 | | Full README written with setup, example requests, API summary, tests, limitations and the educational-use notice; six dashboard screenshots added to `docs/images/` | None | None |
| 2026-12-15 | 8.5 | | Learning notes for Phases 1, 4, 5 and 6 and the portfolio summary written in `docs/06`; Phase 4 and 5 notes were deferred from earlier phases by author decision | Notes were drafted from the repo and edited by the author | None |
| 2026-12-15 | 8.7 | | Changelog dated v1.0.0, README status updated, tag `v1.0.0` created, GitHub release published, Issues, milestones and board closed out | UI redesign deferred to a later release | None |
| 2026-12-15 | 8.6 | | Clean-clone test passed in under 10 minutes; README, tests and dashboard worked on a fresh clone and fresh databases | First runs failed: `npm install` stripped the rolldown platform binding entries from `package-lock.json`, so `npm test` could not start. Lockfiles regenerated (16 binding entries) and README changed to `npm ci` | None |
| 2026-12-15 | Post-v1 UI redesign | | Redesigned all frontend routes with a shared responsive visual system; patient search and accessible field-error associations added; frontend typecheck, lint and production build pass; live route and interaction review completed | Existing screenshots retained: the integrated browser produced 1440x900 files with only a 938x586 page viewport, leaving blank canvas; no reliable refreshed captures available | None |
| 2026-12-15 | Post-v1 UI readability audit | | Raised important UI text to 13–15px tokens, improved contrast and focus states, enlarged controls, and reviewed desktop/mobile renderings for all routes; frontend typecheck, lint, build and format check pass | Horizontal scrolling remains intentional for dense data tables on narrow screens | None |

## 7. Approval log

| Date | Decision | Status |
|---|---|---|
| 2026-12-10 | Scope (Must, Should, Could split) | Approved |
| 2026-12-10 | ADR-001 to ADR-012, including Vitest, Supertest, `tsx` and `tsc` | Approved |
| 2026-12-10 | Phase order for 3, 4 and 5: FHIR, then HL7 v2, then DICOM | Approved |
| 2026-12-10 | Repository name: Healthcare Integration Platform (GitHub name `healthcare-integration-platform`), created by the author in sub-phase 1.3 | Approved |
| 2026-12-11 | Split of the documentation into the files in section 1 | Approved |
| 2026-12-11 | Phase 0 sign-off and start of Phase 1 | Approved |
| 2026-12-11 | Phase 1 exit gate (tag `v0.1.0`) | Approved |
| 2026-12-11 | Start of Phase 2 | Approved |
| 2026-12-11 | Phase 2 exit gate (tag `v0.2.0`) | Approved |
| 2026-12-11 | Start of Phase 3 | Approved |
| 2026-12-12 | Phase 3 exit gate (tag `v0.3.0`) | Approved |
| 2026-12-12 | Start of Phase 4 | Approved |
| 2026-12-12 | Phase 4 exit gate (tag `v0.4.0`) | Approved |
| 2026-12-12 | Start of Phase 5 | Approved |
| 2026-12-13 | Phase 5 exit gate (tag `v0.5.0`) | Approved |
| 2026-12-13 | Start of Phase 6 | Approved |
| 2026-12-14 | Phase 6 exit gate (tag `v0.6.0`) | Approved |
| 2026-12-14 | Start of Phase 7 | Approved |
| 2026-12-14 | Phase 7 exit gate (tag `v0.7.0`) | Approved |
| 2026-12-15 | Start of Phase 8 | Approved |
| 2026-12-15 | Amend ADR-011: Vitest and Supertest cover the backend only; the frontend uses the manual smoke checklist | Approved |
| 2026-12-15 | Phase 8 exit gate (tag `v1.0.0`) | Approved |
