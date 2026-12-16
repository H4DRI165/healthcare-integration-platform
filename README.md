# Healthcare Integration Platform

A small full-stack learning project that shows how a registration system, a clinical data system and an imaging system exchange information using **HL7 v2**, **HL7 FHIR** and **DICOM** (with DCMTK). One patient identifier, the MRN, ties all three together.

> **Educational project.** Not for clinical use. Do not use real patient data. Not compliant with any healthcare regulation. The application has no authentication: run it only on your own machine and do not expose it to a network. The API listens on `127.0.0.1` only.

## Status

Version 1.0.0. All Must and Should requirements are implemented and tested. See [docs/CHANGELOG.md](docs/CHANGELOG.md) and [docs/00-index-and-roadmap.md](docs/00-index-and-roadmap.md).

## What it does

| Standard | What the project does |
|---|---|
| HL7 v2 | `POST /api/hl7/messages` accepts ADT^A04 (register) and ADT^A08 (update), parsed by a hand-written parser. Replies with an ACK: AA (applied), AE (valid but cannot be applied), AR (cannot be read). |
| HL7 FHIR | `/fhir/Patient` and `/fhir/Observation`: create, read, update (Patient only), search. Errors come back as an OperationOutcome. Search results are a searchset Bundle. |
| DICOM | `POST /api/dicom/upload` takes a DICOM file, runs DCMTK `dcm2json`, stores the study metadata and links it to a patient by matching PatientID to MRN. No match stores the study as unlinked. |
| Logging | Every FHIR, HL7 v2 and DICOM operation writes one log row, success or failure. `GET /api/logs` filters by source and status. |
| Dashboard | React app: patient list and forms, patient detail, imaging studies with upload, integration log, HL7 send page. |

The end-to-end scenario (HL7 register, FHIR read, FHIR observation, DICOM upload, HL7 update, dashboard check, duplicate rejected) is in [docs/07-end-to-end-checklist.md](docs/07-end-to-end-checklist.md).

## Screenshots

| | |
|---|---|
| ![Patient list](docs/images/patients.png) | ![Patient detail](docs/images/patient-detail.png) |
| Patient list | Patient detail with observation and study |
| ![Form errors](docs/images/patient-form-errors.png) | ![Imaging studies](docs/images/imaging.png) |
| Validation errors on the patient form | Imaging studies, one linked and one not |
| ![Integration log](docs/images/log.png) | ![HL7 ACK](docs/images/hl7-ack.png) |
| Integration log | HL7 send page showing an ACK AE |

All data in the screenshots is synthetic.

## Tech stack

- Backend: Node.js, Express 5, TypeScript, PostgreSQL through `pg` (plain SQL, no ORM), multer for uploads.
- Frontend: React, TypeScript, Vite, React Router, plain CSS.
- Standards tooling: DCMTK (`dcm2json`), hand-written HL7 v2 parser, plain TypeScript FHIR types.
- Tests: Vitest and Supertest (backend), Postman and Newman, manual frontend checklist.
- Quality: strict TypeScript, ESLint, Prettier.

## Requirements

Windows 10 or 11 is the tested platform. Versions below are the ones used during development.

| Tool | Version used |
|---|---|
| Node.js LTS and npm | v24.16.0 and 11.5.2 |
| Git | 2.46 |
| PostgreSQL | 19.0 |
| DCMTK for Windows | 3.7.1 |

Install DCMTK and add its `bin` folder to the PATH, or set `DCMTK_PATH` (see below). Check:

```powershell
dcm2json --version
```

## Setup (Windows, PowerShell)

### 1. Clone

```powershell
git clone https://github.com/H4DRI165/healthcare-integration-platform.git
cd healthcare-integration-platform
```

### 2. Create the databases

`hip_dev` is for running the app. `hip_test` is for the test suite, which empties its tables. The test database name must end in `_test`.

```powershell
psql -U postgres -c "CREATE DATABASE hip_dev;"
psql -U postgres -c "CREATE DATABASE hip_test;"
```

### 3. Backend

```powershell
cd backend
Copy-Item .env.example .env
```

Edit `backend/.env`. Replace `CHANGE_ME` with your PostgreSQL password. If the password has special characters, URL-encode them.

| Variable | Meaning |
|---|---|
| `PORT` | API port, default 3000 |
| `CORS_ORIGIN` | Frontend origin, `http://localhost:5173` |
| `DATABASE_URL` | Connection string for `hip_dev` |
| `TEST_DATABASE_URL` | Connection string for `hip_test` (must differ from `DATABASE_URL`) |
| `DCMTK_PATH` | Folder with `dcm2json.exe`, for example `C:\dcmtk\bin`. Leave empty when DCMTK is on the PATH. |
| `UPLOAD_MAX_MB` | Maximum DICOM upload size |
| `STORAGE_DIR` | Where accepted DICOM files are kept |
| `TMP_DIR` | Temporary upload folder |

Then:

```powershell
npm ci
npm run migrate
npm run dev
```

Use `npm ci`, not `npm install`. It installs exactly what `package-lock.json` lists. `npm install` can rewrite the lockfile and drop the platform binaries that Vitest needs on Windows.

The API runs at `http://127.0.0.1:3000`. Check `http://127.0.0.1:3000/api/health`. Expect `{"status":"ok","database":"ok"}`.

### 4. Frontend

In a second terminal:

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

Open `http://localhost:5173`. The port is fixed because it must match `CORS_ORIGIN`.

## Example requests

Run from the repository root with the API running. `curl.exe` is used because `curl` in PowerShell is an alias for another command. The sample files are in `samples/`.

Register a patient with HL7 v2 (expect an ACK with `AA`):

```powershell
curl.exe -X POST http://127.0.0.1:3000/api/hl7/messages -H "Content-Type: text/plain" --data-binary "@samples/hl7/a04-register.hl7"
```

Read the same patient as FHIR (on a clean database the id is 1):

```powershell
curl.exe http://127.0.0.1:3000/fhir/Patient/1
```

Post a FHIR Observation for that patient:

```powershell
curl.exe -X POST http://127.0.0.1:3000/fhir/Observation -H "Content-Type: application/json" --data-binary "@samples/fhir/observation.json"
```

Upload a DICOM file whose PatientID is `MRN0001`:

```powershell
curl.exe -X POST -F "file=@samples/dicom/ct-study.dcm" http://127.0.0.1:3000/api/dicom/upload
```

List the integration log:

```powershell
curl.exe "http://127.0.0.1:3000/api/logs?limit=10"
```

Sending the A04 sample twice returns an ACK with `AE`, because the MRN already exists.

## API summary

Full tables and field mappings are in [docs/03-data-model-and-api.md](docs/03-data-model-and-api.md).

| Method and path | Purpose |
|---|---|
| GET `/api/health` | API and database check |
| GET, POST `/api/patients` | List, create |
| GET, PUT, DELETE `/api/patients/{id}` | Read, update, delete |
| GET `/api/patients/{id}/observations` | Observations for the dashboard |
| POST, GET, PUT `/fhir/Patient`, `/fhir/Patient/{id}` | FHIR Patient create, read, update |
| GET `/fhir/Patient?family=&identifier=` | FHIR Patient search |
| POST `/fhir/Observation` | FHIR Observation create |
| GET `/fhir/Observation/{id}`, `/fhir/Observation?patient={id}` | Read, search by patient |
| POST `/api/hl7/messages` | HL7 v2 text in, ACK text out |
| POST `/api/dicom/upload` | DICOM file upload (multipart field `file`) |
| GET `/api/imaging-studies`, `/api/imaging-studies/{id}` | List, read studies. `?patientId=` filters. |
| GET `/api/logs?source=&status=&limit=` | Integration log, newest first |

## Tests

Backend, from `backend/`. The test database `hip_test` must exist and `TEST_DATABASE_URL` must be set. Migrations are applied automatically before the tests.

```powershell
npm test
npm run coverage
npm run lint
npm run typecheck
npm run format:check
```

`npm run coverage` enforces 80 percent line coverage per file on the parsers and validators.

If you ran `npm install` and `npm test` fails with "Cannot find native binding", run `git checkout package-lock.json`, delete `node_modules`, and run `npm ci`.

Frontend, from `frontend/`:

```powershell
npm run lint
npm run typecheck
npm run build
```

The frontend has no automated tests. It is checked with [docs/08-frontend-smoke-checklist.md](docs/08-frontend-smoke-checklist.md).

Postman collections are in `postman/`. With the API running, from the repository root:

```powershell
npx newman run postman/healthcare-integration-platform.postman_collection.json -e postman/local.postman_environment.json
```

The end-to-end collection (`postman/e2e-scenario.postman_collection.json`) needs a clean database. Reset steps are in [docs/07-end-to-end-checklist.md](docs/07-end-to-end-checklist.md). Run it before the main collection, which leaves rows behind.

## Project structure

```
backend/
  src/modules/       patients, fhir, hl7v2, dicom, logs
  src/shared/        config, database, migrations, errors, middleware
  sql/               numbered migration scripts
  tests/             unit, route and integration tests
frontend/            React dashboard (Vite)
samples/             synthetic HL7, FHIR and DICOM files
postman/             collections and Local environment
docs/                charter, architecture, API, test plan, notes
```

Each backend module has a route file (HTTP only), a service file (business rules) and a repository file (SQL only). HL7, FHIR and DICOM code all go through the patients service, so patient identity has one rule set.

## Documentation

| Document | Contents |
|---|---|
| [00 Index and roadmap](docs/00-index-and-roadmap.md) | Index, roadmap, progress log |
| [01 Charter and PRD](docs/01-charter-and-prd.md) | Requirements, scenario, glossary |
| [02 Architecture](docs/02-architecture.md) | Modules, flows, decisions (ADRs), security |
| [03 Data model and API](docs/03-data-model-and-api.md) | Tables, endpoints, mappings |
| [04 Test plan](docs/04-test-plan.md) | Test levels, traceability, results |
| [05 Engineering guide](docs/05-engineering-guide.md) | Process, conventions, dependencies |
| [06 Learning notes](docs/06-learning-notes.md) | What was learned about each standard |
| [07 End-to-end checklist](docs/07-end-to-end-checklist.md) | Full scenario run |
| [08 Frontend smoke checklist](docs/08-frontend-smoke-checklist.md) | Dashboard checks |
| [Changelog](docs/CHANGELOG.md) | Release notes |

## Limitations

- Educational only. No real patient data, no clinical safety claim, no regulatory compliance.
- No authentication or user roles. Local use only.
- One patient identifier (the MRN) is shared by all three standards. Real systems use a master patient index.
- HL7 v2: only ADT^A04 and ADT^A08, and only the MSH, PID and PV1 segments. Messages arrive over HTTP, not MLLP.
- FHIR: a small hand-written subset of Patient and Observation with simple validation rules. Not full profile validation and not a complete FHIR server.
- DICOM: files arrive by HTTP upload, not by DICOM network protocol. Only eight tags are mapped. Pixel data is not processed or viewed.
- Raw message payloads are stored in clear text in the log table. Real systems would not do that.
- The frontend has no automated tests.
- Accepted DICOM files stay in `STORAGE_DIR` (default `backend/storage`) and are never deleted automatically. To clean up, stop the API, delete the files in that folder, and clear `imaging_studies` (see the reset steps in `docs/07-end-to-end-checklist.md`).

Planned stretch items after 1.0: HL7 v2 over MLLP (FR-24) and DICOM receive with `storescp` (FR-35).