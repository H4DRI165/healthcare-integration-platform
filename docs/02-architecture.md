# Architecture, Decisions and Security

Version 0.2 | 11 December 2026 | Status: Approved

Part of the Healthcare Integration Platform documentation set. See `00-index-and-roadmap.md` for the index.

## 1. Architecture summary

The system is a monolith: one React single-page application, one Node.js and Express API process and one PostgreSQL database. DCMTK runs as external command-line programs started by the API. External systems (a registration system sending HL7 v2, a FHIR client, a DICOM source) are simulated with Postman, sample files and small scripts.

## 2. System context

```
  Postman / scripts            Browser (React dashboard)
  (HL7 v2, FHIR, DICOM)                  |
          |                              |
          +-------------+----------------+
                        |  HTTP (JSON, text, multipart)
                        v
              +---------------------+       +-----------------+
              |  Express API        |------>|  DCMTK (dcm2json,|
              |  (Node + TypeScript)|  exec |  dcmodify, ...) |
              +---------------------+       +-----------------+
                        |
                        v
                 +---------------+
                 |  PostgreSQL   |
                 +---------------+
```

## 3. Backend module structure

The backend is one deployable unit organized into modules. Each module has a clear job.

| Module | Job |
|---|---|
| `patients` | Patient CRUD and the shared patient service used by every other module |
| `fhir` | FHIR routes, validation and conversion between FHIR JSON and database rows |
| `hl7v2` | HL7 v2 parser, ACK builder and ADT handler |
| `dicom` | Upload handling, DCMTK runner, output parser and study service |
| `logs` | Integration log writer and reader |
| `shared` | Configuration, database pool, error types and error-handling middleware |

Within a module, three simple layers apply: a route file (HTTP only), a service file (business rules) and a repository file (SQL only). No further layering or design patterns are used. HL7, FHIR and DICOM code never touch each other directly: all three call the `patients` service, which keeps one rule set for creating and updating patients.

## 4. Repository layout

```
healthcare-integration-platform/
  docs/                  this documentation set, plus diagrams
  backend/
    src/
      modules/ (patients, fhir, hl7v2, dicom, logs)
      shared/
      app.ts             Express app setup
      server.ts          starts the server
    tests/
    sql/                 numbered migration scripts
  frontend/
    src/ (pages, components, api)
  samples/
    hl7/                 hand-written synthetic ADT messages
    fhir/                example Patient and Observation JSON
    dicom/               synthetic sample DICOM files
  postman/               exported Postman collection
  README.md
```

## 5. Key flows

**HL7 v2 ADT^A04.** Client posts text. The HL7 route passes it to the parser. The parser returns a structured message or an error (ACK AR). The ADT handler calls the patients service. The result is turned into an ACK (AA or AE). A log record is written in every case.

**FHIR Patient create.** Client posts JSON. The validator checks the rules in `03-data-model-and-api.md` section 3.2. The converter maps the resource to the internal patient shape. The patients service stores it. The response returns the stored patient as FHIR JSON with status 201.

**DICOM upload.** Client uploads a file. The file is saved to a temporary folder with a generated name. The route checks the `DICM` marker, then the DCMTK runner starts `dcm2json` with the file path as an argument (never through a shell). The parser reads the tags. The study service finds the patient by MRN and stores the study. A log record is written. The file is kept in a `storage` folder only if the study is stored; otherwise it is deleted.

## 6. Error handling

One error-handling middleware converts known error types (validation, not found, conflict, DCMTK failure) into HTTP status codes and a consistent JSON body. FHIR routes use OperationOutcome. HL7 routes return ACK messages. A request rejected before a message can be read (too large, unknown charset, broken JSON) returns the standard JSON error body instead. Unexpected errors return 500 with no internal details and are written to the integration log.

## 7. Frontend architecture

A React and TypeScript single-page application built with Vite. React Router provides pages. A small `api` folder holds fetch functions. State is local component state and plain hooks; no state-management library is used. Styling is plain CSS. The frontend only calls the `/api` endpoints, not the `/fhir` endpoints.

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
| ADR-011 | Vite for the React build, Vitest for frontend and backend tests, Supertest for API tests | One test runner for both sides reduces tooling to learn. | Accepted |
| ADR-012 | `tsx` for running TypeScript in development and `tsc` for production builds | Simple and fast; no extra build tool. | Accepted |

## 9. Security and privacy notes

This project holds no real patient data and does not aim to be secure enough for it. Even so, good habits are part of the portfolio value.

- Only synthetic patients are created. Sample DICOM files are hand-built synthetic files, not downloads from public test sets, and are inspected with `dcmdump` before use. Postman and sample files never contain real data.
- The README carries a clear notice: educational project, not for clinical use, not for real data.
- DCMTK is started with `execFile` and an argument array. Uploaded file names are never used on disk; a generated name is used instead.
- Upload limits: maximum file size (for example 50 MB) and a DICOM check (the `DICM` marker at byte 128).
- All SQL uses parameterized queries. No string concatenation of user input.
- Secrets (database password) live in a `.env` file that is excluded from Git by `.gitignore`; a `.env.example` is committed instead.
- Raw payloads stored in `integration_logs` are synthetic; real systems would not store them in clear text.
- CORS is limited to the local frontend origin.
