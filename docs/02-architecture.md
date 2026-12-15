# Architecture, Decisions and Security

Version 0.4 | 15 December 2026 | Status: Approved

Part of the Healthcare Integration Platform documentation set. See `00-index-and-roadmap.md` for the index.

## 1. Architecture summary

The system is a monolith: one Node.js and Express API process and one PostgreSQL database, with a React single-page application as the dashboard. The API runs the DCMTK tool `dcm2json` as an external command-line program. External systems (a registration system sending HL7 v2, a FHIR client, a DICOM source) are simulated with Postman and sample files.

## 2. System context

```mermaid
flowchart TD
  client["Postman and scripts<br/>(HL7 v2, FHIR, DICOM)"]
  browser["React dashboard"]
  api["Express API<br/>(Node and TypeScript)"]
  dcmtk["DCMTK dcm2json"]
  db[("PostgreSQL")]
  files["tmp and storage folders"]

  client -->|"HTTP: JSON, text, multipart"| api
  browser -.->|"HTTP: /api"| api
  api -->|"execFile"| dcmtk
  api --> db
  api --> files
```

`dcmodify` and `dcmdump` are used by hand to prepare and inspect sample files. The API does not run them.

## 3. Backend module structure

The backend is one deployable unit organized into modules. Each module has a clear job.

| Module | Job |
|---|---|
| `patients` | Patient CRUD and the shared patient service used by every other module |
| `fhir` | FHIR routes, validation and conversion between FHIR JSON and database rows |
| `hl7v2` | HL7 v2 parser, ACK builder and ADT handler |
| `dicom` | Upload handling, DCMTK runner, tag parser and study service |
| `logs` | Integration log writer and reader |
| `shared` | Configuration, database pool, migrations, error types, error-handling middleware and health route |

Within a module, three simple layers apply: a route file (HTTP only), a service file (business rules) and a repository file (SQL only). HL7, FHIR and DICOM code never touch each other directly: all three call the `patients` service, which keeps one rule set for patient identity.

`compose-services.ts` wires repositories, services and logging wrappers in one place, so the server and the tests use the same wiring.

## 4. Repository layout

```
healthcare-integration-platform/
  docs/                  this documentation set (diagrams are inline Mermaid)
    images/              README and smoke checklist screenshots
  backend/
    src/
      modules/           patients, fhir, hl7v2, dicom, logs
      shared/
      app.ts             Express app setup
      compose-services.ts  service wiring
      migrate.ts         applies the SQL migrations
      server.ts          starts the server
    tests/               unit, route and integration tests
    sql/                 numbered migration scripts
  frontend/              React dashboard (Vite)
  samples/
    hl7/                 hand-written synthetic ADT messages
    fhir/                example Patient and Observation JSON
    dicom/               synthetic sample DICOM files
  postman/               main collection, end-to-end collection and Local environment (JSON, run with Newman)
  README.md
```

## 5. Key flows

### 5.1 HL7 v2 ADT message

```mermaid
sequenceDiagram
  participant C as Client
  participant R as HL7 route
  participant H as Parser and ADT handler
  participant P as Patients service
  participant L as Logs service

  C->>R: POST /api/hl7/messages (text)
  R->>H: parse and apply
  alt cannot be parsed or unsupported type
    H-->>R: parse error
    R->>L: HL7_PARSE_ERROR, ERROR
    R-->>C: 200, ACK AR
  else valid message
    H->>P: A04 create, or A08 find by MRN and update
    alt cannot be applied
      H-->>R: application error
      R->>L: ADT_A04 or ADT_A08, ERROR
      R-->>C: 200, ACK AE
    else applied
      R->>L: ADT_A04 or ADT_A08, SUCCESS
      R-->>C: 200, ACK AA
    end
  end
```

### 5.2 FHIR Patient create

```mermaid
sequenceDiagram
  participant C as Client
  participant R as FHIR route
  participant W as Logging wrapper
  participant P as Patients service
  participant E as Error middleware
  participant L as Logs service

  C->>R: POST /fhir/Patient
  R->>R: validate and convert
  alt invalid resource
    R->>E: validation error
    E->>L: FHIR_REQUEST_REJECTED, ERROR
    E-->>C: 400, OperationOutcome
  else valid resource
    R->>W: create
    W->>P: create
    alt duplicate MRN
      P-->>W: conflict
      W->>L: FHIR_PATIENT_CREATE, ERROR
      W->>E: conflict
      E-->>C: 409, OperationOutcome
    else stored
      P-->>W: patient
      W->>L: FHIR_PATIENT_CREATE, SUCCESS
      R-->>C: 201, Location, FHIR Patient
    end
  end
```

Observation create follows the same shape. The observations service first checks that the patient exists, and returns 404 if not.

### 5.3 DICOM upload

```mermaid
sequenceDiagram
  participant C as Client
  participant R as Upload route
  participant D as DCMTK runner and tag parser
  participant S as Study service
  participant P as Patients service
  participant L as Logs service

  C->>R: POST /api/dicom/upload (multipart)
  R->>R: save to tmp under a generated name
  R->>R: check the DICM marker
  R->>D: dcm2json and read tags
  R->>R: copy to storage
  R->>S: store study
  S->>P: find patient by MRN
  S-->>R: study, linked or unlinked
  R->>R: delete tmp file
  R->>L: STUDY_UPLOAD, SUCCESS
  R-->>C: 201, study JSON
```

On any known failure the route writes a `STUDY_UPLOAD` ERROR row, deletes the temporary file and any stored copy, and returns 400, 409, 422 or 500.

### 5.4 Request rejected before a handler

A body that is too large, has an unknown charset or is broken JSON never reaches its handler. The error middleware writes one ERROR row for FHIR, HL7 v2 and DICOM upload requests, then returns the 4xx status. `/fhir` answers with an OperationOutcome, all other paths with the standard JSON error body.

## 6. Error handling

One error-handling middleware turns known errors (validation, not found, conflict, unprocessable file, DCMTK unavailable, rejected request, input that cannot be stored) into an HTTP status and a consistent body. FHIR routes use OperationOutcome. HL7 routes return ACK messages. A request rejected before a message can be read (too large, unknown charset, broken JSON) returns the standard JSON error body instead. Unexpected errors return 500 with no internal details and are written to the integration log with source `API`.

## 7. Frontend architecture

A React and TypeScript single-page application built with Vite. React Router provides pages. A small `api` folder holds fetch functions. State is local component state and plain hooks; no state-management library is used. Styling is plain CSS. The frontend only calls the `/api` endpoints, not the `/fhir` endpoints. It has no automated tests; it is checked with `08-frontend-smoke-checklist.md` (ADR-011).

## 8. Architecture Decision Records

Each record states the decision and its consequence. All records below were approved on 11 December 2026. Changes need a new or amended record and an entry in `CHANGELOG.md`.

| ID | Decision | Reason and consequence | Status |
|---|---|---|---|
| ADR-001 | Modular monolith (one backend process, separated modules) | Simplest option that still shows clean structure. No network calls between modules, easy to debug. Cannot scale modules independently, which is irrelevant here. | Accepted |
| ADR-002 | PostgreSQL with plain SQL through the `pg` library, no ORM | Writing SQL is part of the learning goal and avoids hidden behavior. More typing than an ORM. | Accepted |
| ADR-003 | Parse HL7 v2 by hand | ADT messages are split on pipes, carets and line breaks. Writing the parser teaches the format. A library can be considered later if the parser proves insufficient. | Accepted |
| ADR-004 | FHIR JSON handled with plain TypeScript interfaces and a small hand-written validator; no FHIR library | Keeps dependencies low and shows the actual JSON shape. Limited validation, see ADR-006. | Accepted |
| ADR-005 | DCMTK called as command-line tools through `child_process.execFile` with an argument array; output is read from `dcm2json`, not `dcmdump` text | `execFile` does not start a shell, so a file name cannot be turned into a command (command injection). `dcm2json` returns each element as an object with `vr` and a `Value` array, so a value containing `#`, `]` or `\` cannot break the parser; `dcmdump` prints such values raw and unescaped (verified in sub-phase 5.3 with a modified StudyDescription). Consequence: pixel data is inlined as base64 in the JSON, so the `execFile` `maxBuffer` is derived from `UPLOAD_MAX_MB` (about 1.4 times the file limit plus headroom), and only the tags listed in `03-data-model-and-api.md` section 3.3 are extracted, not the whole data set. | Accepted |
| ADR-006 | Validate only the FHIR rules in `03-data-model-and-api.md` section 3.2 | Full profile validation is a large topic that would hide the core learning. | Accepted |
| ADR-007 | Patient identity is matched only by MRN across HL7, FHIR and DICOM | Makes the integration scenario possible. Real systems need an enterprise master patient index; this is a known simplification. | Accepted |
| ADR-008 | HL7 v2 is received through HTTP first; MLLP over TCP is a Could item | Lets the parser be learned and tested without networking. MLLP can be added later without changing the parser. | Accepted |
| ADR-009 | DICOM files are uploaded over HTTP first; `storescp` is a Could item | Same reasoning as ADR-008. | Accepted |
| ADR-010 | No authentication | Synthetic data, local use only. The README states that the system must not be exposed to a network or used with real data. | Accepted |
| ADR-011 | Vite for the React build, Vitest and Supertest for backend tests (amended 15 December 2026: the frontend has no automated tests and is checked with the manual smoke checklist) | One test runner is enough for the backend. Frontend tests would add a browser-like test environment and extra dependencies (NFR-09) for a thin dashboard. Consequence: frontend regressions are caught only by the manual checklist. | Accepted |
| ADR-012 | `tsx` for running TypeScript in development and `tsc` for production builds | Simple and fast; no extra build tool. | Accepted |
| ADR-013 | Add `GET /api/patients/{id}/observations` and `GET /api/imaging-studies?patientId=` for the dashboard (approved 14 December 2026) | The frontend stays on `/api`. Calling `/fhir` would write a log row on every page view. These reads are not logged. | Accepted |
| ADR-014 | Redesign the existing dashboard presentation without changing routes, API contracts, dependencies or frontend architecture | The v1 dashboard meets its functional goals, but the visual redesign was deferred at release. A cohesive responsive shell and shared visual tokens improve readability and operational clarity while retaining the existing React, TypeScript, Router and plain CSS stack. | Accepted |

## 9. Security and privacy notes

This project holds no real patient data and does not aim to be secure enough for it. Even so, good habits are part of the portfolio value.

- Only synthetic patients are created. Sample DICOM files are hand-built synthetic files, not downloads from public test sets, and are inspected with `dcmdump` before use. Postman and sample files never contain real data.
- The README carries a clear notice: educational project, not for clinical use, not for real data.
- The server listens on `127.0.0.1` only.
- DCMTK is started with `execFile` and an argument array. Uploaded file names are never used on disk; a generated name is used instead.
- Upload limits: maximum file size (`UPLOAD_MAX_MB`) and a DICOM check (the `DICM` marker at byte 128).
- All SQL uses parameterized queries. No string concatenation of user input.
- Secrets (database password) live in a `.env` file that is excluded from Git by `.gitignore`; a `.env.example` is committed instead.
- Raw payloads stored in `integration_logs` are synthetic; real systems would not store them in clear text.
- CORS is limited to the local frontend origin.
