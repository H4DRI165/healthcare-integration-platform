# Data Model, API and Integration Mapping

Version 0.4 | 15 December 2026 | Status: Approved

Part of the Healthcare Integration Platform documentation set. See `00-index-and-roadmap.md` for the index.

## 1. Data model

PostgreSQL, four tables. Table and column names use snake_case. Schema changes are made with numbered SQL scripts kept in `backend/sql/`: migration 001 (patients, integration_logs) in Phase 2, migration 002 (observations) in Phase 3 and migration 003 (imaging_studies) and migration 004 (drops an unused index) in Phase 5.

**patients**

| Column | Type | Notes |
|---|---|---|
| id | serial primary key | Used as the FHIR resource id |
| mrn | text, unique, not null | Shared identifier across HL7, FHIR and DICOM |
| family_name | text, not null | |
| given_name | text, not null | |
| birth_date | date, not null | |
| gender | text, not null | Check constraint: male, female, other, unknown |
| created_at | timestamptz | Default now() |
| updated_at | timestamptz | Set on every update |

**observations**

| Column | Type | Notes |
|---|---|---|
| id | serial primary key | |
| patient_id | integer, not null | Foreign key to patients(id) |
| status | text, not null | FHIR status such as final |
| code | text, not null | For example a LOINC code |
| code_system | text, not null | For example http://loinc.org |
| display | text | Human-readable name |
| value_number | numeric | Used for quantity values |
| value_unit | text | |
| value_text | text | Used for text values |
| effective_at | timestamptz | When the measurement was taken |
| created_at | timestamptz | Default now() |

**imaging_studies**

| Column | Type | Notes |
|---|---|---|
| id | serial primary key | |
| patient_id | integer, null | Foreign key to patients(id); null when unlinked |
| dicom_patient_id | text | PatientID read from the file |
| study_instance_uid | text, unique, not null | DICOM identifier for the study |
| study_date | date | |
| modality | text | For example CT, MR, CR |
| study_description | text | |
| file_name | text | Stored file name |
| metadata | jsonb | Full set of extracted tags |
| created_at | timestamptz | Default now() |

**integration_logs**

| Column | Type | Notes |
|---|---|---|
| id | serial primary key | |
| source | text, not null | API, FHIR, HL7V2 or DICOM. API marks operations made through `/api/patients` and unexpected server errors |
| action | text, not null | For example PATIENT_CREATE, ADT_A04 |
| status | text, not null | SUCCESS or ERROR |
| patient_id | integer, null | Foreign key where known; set to null when that patient is deleted |
| message | text | Short human-readable result |
| raw_payload | text | The original message or resource, for debugging |
| created_at | timestamptz | Default now() |

Relationships: one patient has many observations and many imaging studies; a log record may reference one patient. Deleting a patient that has observations or studies is blocked. Deleting a patient that only has log records is allowed; the log records stay and their `patient_id` becomes null.

## 2. API specification

Base URL in development: `http://localhost:3000`. All JSON unless stated. The Postman collection in `postman/` is the executable version of this table.

| Method and path | Purpose | Success | Errors |
|---|---|---|---|
| GET `/api/health` | Server and database check | 200 | 500 |
| GET `/api/patients` | List patients | 200 | |
| POST `/api/patients` | Create patient | 201 | 400, 409 |
| GET `/api/patients/{id}` | Get patient | 200 | 404 |
| GET `/api/patients/{id}/observations` | Patient's observations (not logged) | 200 | 400, 404 |
| PUT `/api/patients/{id}` | Update patient | 200 | 400, 404, 409 |
| DELETE `/api/patients/{id}` | Delete patient | 204 | 404, 409 |
| POST `/fhir/Patient` | Create from FHIR Patient | 201 | 400 (OperationOutcome), 409 |
| GET `/fhir/Patient/{id}` | Read FHIR Patient | 200 | 404 |
| PUT `/fhir/Patient/{id}` | Update from FHIR Patient | 200 | 400, 404, 409 |
| GET `/fhir/Patient?family=&identifier=` | Search | 200 (Bundle) | |
| POST `/fhir/Observation` | Create Observation | 201 | 400, 404 (unknown patient) |
| GET `/fhir/Observation/{id}` | Read Observation | 200 | 404 |
| GET `/fhir/Observation?patient={id}` | Search by patient | 200 (Bundle) | |
| POST `/api/hl7/messages` | Send HL7 v2 text (content type text/plain) | 200 (ACK text) | ACK AE or AR in the body |
| POST `/api/dicom/upload` | Upload DICOM file (multipart) | 201 | 400, 409, 422, 500 |
| GET `/api/imaging-studies?patientId=` | List studies, optionally for one patient | 200 | 400, 404 |
| GET `/api/imaging-studies/{id}` | Study with metadata | 200 | 404 |
| GET `/api/logs?source=&status=&limit=` | List log records, newest first | 200 | 400 |

Standard JSON error body: `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [] } }`. The HL7 endpoint returns 200 even for AE and AR because the outcome is carried by the ACK, which is how HL7 senders expect to receive it.

**FHIR Patient search (FR-13).** `GET /fhir/Patient` returns a searchset `Bundle`. `family` matches `family_name` exactly but without case sensitivity; `identifier` matches `mrn` exactly. The two parameters combine with AND. No parameter means no filter, so every patient is returned. A repeated parameter returns a validation OperationOutcome.

**FHIR Observation search (FR-15).** `GET /fhir/Observation?patient={id}` returns a searchset `Bundle` of that patient's observations. The `patient` parameter is required and must be a positive integer; a missing or repeated value returns a validation OperationOutcome and an unknown patient returns 404.

**Patient JSON shape on `/api/patients`.** Field names are camelCase: `id`, `mrn`, `familyName`, `givenName`, `birthDate` (YYYY-MM-DD), `gender`, `createdAt` and `updatedAt` (ISO 8601). POST and PUT accept the five editable fields (`mrn`, `familyName`, `givenName`, `birthDate`, `gender`), and PUT replaces all five. `GET /api/patients/{id}` returns the patient fields only. Observations are read through `GET /fhir/Observation?patient={id}`; imaging studies are added in Phase 5. An invalid id in the path (not a positive integer) returns 400.

**Log JSON shape on `/api/logs`.** Field names are camelCase: `id`, `source`, `action`, `status`, `patientId` (null when unknown), `message`, `rawPayload` and `createdAt`. The `source` and `status` filters are optional and not case-sensitive. An empty value means no filter. An unknown value returns 400. `limit` is optional (default 100, maximum 500). In Phase 2, log rows with source `API` are written for patient create, update and delete through `/api/patients` (actions `PATIENT_CREATE`, `PATIENT_UPDATE`, `PATIENT_DELETE`) and for unexpected server errors (action `UNEXPECTED_ERROR`). On `/api/patients`, reads and requests rejected by input validation are not logged. On `/fhir`, a request rejected by validation or with malformed JSON is logged as `FHIR_REQUEST_REJECTED`. `patientId` is null for failed operations and for deletes, because the row is written after the patient is gone or when the patient is unknown. HL7V2 rows use action `ADT_A04` or `ADT_A08` for a parsed message and `HL7_PARSE_ERROR` when it cannot be parsed. Every HL7 message writes one row, including AE and AR outcomes. Every DICOM upload writes one `DICOM` row with action `STUDY_UPLOAD`; unexpected server errors are logged as `API` `UNEXPECTED_ERROR`. Imaging study reads are not logged. A request body rejected before it reaches its handler is logged as `HL7V2` `HL7_REQUEST_REJECTED`, `DICOM` `STUDY_UPLOAD` or `FHIR` `FHIR_REQUEST_REJECTED`.

## 3. Integration mapping

### 3.1 HL7 v2 ADT to patient

| HL7 field | Meaning | Maps to |
|---|---|---|
| MSH-9 | Message type and trigger (ADT^A04 or ADT^A08) | Decides create or update |
| MSH-10 | Message control id | Echoed in the ACK (MSA-2) |
| PID-3 | Patient identifier list; first component of the first repetition | patients.mrn |
| PID-5 | Name; component 1 is family, component 2 is given | patients.family_name, given_name |
| PID-7 | Date of birth, format YYYYMMDD | patients.birth_date |
| PID-8 | Administrative sex: M, F, O, U | patients.gender: male, female, other, unknown |
| PV1-2 | Patient class (for example I, O) | Stored in the log message only; the application has no visit table |

Rules: ADT^A04 with an MRN that already exists returns ACK AE. ADT^A08 with an unknown MRN returns ACK AE. A message that is not ADT^A04 or ADT^A08, or that lacks MSH or PID, returns AR. A message containing a NUL character also returns AR. A message whose values cannot be applied returns AE: PID-7 is not a real YYYYMMDD date, PID-8 is not M, F, O or U, or the MRN, family name or given name is missing. Segments are separated by carriage return; the parser also accepts line feed so that sample files edited on Windows still work.

**ACK message.** The reply is two segments, MSH and MSA, separated by carriage return. MSH-3 to MSH-6 are the inbound MSH-5, MSH-6, MSH-3 and MSH-4 (sender and receiver swapped; `HIP` and `SENDER` when missing). MSH-7 is the time of the reply. MSH-9 is `ACK^{trigger event}`, or plain `ACK` when the trigger is unknown. MSH-10 is a generated id. MSH-12 echoes the inbound version, default 2.5. MSA-1 is AA, AE or AR, MSA-2 is the inbound MSH-10 and MSA-3 is a short text in which pipes, carets, tildes, backslashes and line breaks are replaced by spaces.

### 3.2 FHIR validation rules (deliberately simple)

**Patient** must have: `resourceType` equal to `Patient`; at least one `identifier` with a `value` (used as MRN); at least one `name` with `family` and at least one `given`; `gender` in male, female, other, unknown; `birthDate` as YYYY-MM-DD.

**Observation** must have: `resourceType` equal to `Observation`; `status`; `code.coding[0]` with `system` and `code`; `subject.reference` in the form `Patient/{id}` that points to an existing patient; and exactly one of `valueQuantity` (value and unit) or `valueString`. `effectiveDateTime` is optional; when given it is YYYY-MM-DD or a date-time with seconds and a timezone. `/fhir` accepts `application/json` and `application/fhir+json`. The HL7 endpoint accepts `text/plain`, `application/hl7-v2`, `application/hl7-v2+er7` and `x-application/hl7-v2+er7`.

These rules are a learning subset. They are not full FHIR profile validation (ADR-006).

### 3.3 DICOM tags to imaging study

| Tag | Name | Maps to |
|---|---|---|
| (0010,0020) | PatientID | imaging_studies.dicom_patient_id, used to find patients.mrn |
| (0010,0010) | PatientName | metadata only |
| (0010,0030) | PatientBirthDate | metadata only |
| (0010,0040) | PatientSex | metadata only |
| (0020,000D) | StudyInstanceUID | imaging_studies.study_instance_uid |
| (0008,0020) | StudyDate | imaging_studies.study_date |
| (0008,0060) | Modality | imaging_studies.modality |
| (0008,1030) | StudyDescription | imaging_studies.study_description |

All extracted tags are also stored in the `metadata` JSON column, as one entry per tag holding the DCMTK element object (`vr` and `Value`). Tags are read from `dcm2json` output, not from `dcmdump` text (ADR-005), so a value containing `#`, `]` or `\` cannot break the parser. Only the tags in this table are extracted; the pixel data element is ignored.

Linking rule (FR-32). The DICOM PatientID is matched against `patients.mrn` through the patients service. On a match the study is stored with that `patient_id`. On no match, or when the file has no PatientID, the study is still stored, with `patient_id` null; that null is the unlinked flag. A repeated Study Instance UID returns 409.
