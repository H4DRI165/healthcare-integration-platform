# Charter, PRD and Glossary

Version 0.2 | 11 December 2026 | Status: Approved

Part of the Healthcare Integration Platform documentation set. See `00-index-and-roadmap.md` for the index.

## 1. Project charter

**Vision.** A small full-stack application that shows how a hospital registration system, a clinical data system and an imaging system exchange information using the standards HL7 v2, HL7 FHIR and DICOM.

**Purpose.** Learn healthcare interoperability by building it, and produce a portfolio project that demonstrates backend, frontend, database, API design, standards-based integration, testing and documentation skills.

**Success criteria.**

1. One end-to-end scenario (section 2.7) runs from a clean database to a finished state using only the application and Postman.
2. A new reader can install and run the project from the README in under 30 minutes on Windows.
3. Every functional requirement marked Must has a passing test or a documented manual test.
4. The repository contains the documents listed in `00-index-and-roadmap.md`.

**Stakeholders.** The author is the product owner, developer, tester and reviewer. A future reader (recruiter or engineer) is the audience for the repository.

**Constraints.** Solo developer, part-time effort, Windows machine, no budget, synthetic data only. The project is not a production hospital system and makes no claim of clinical safety or regulatory compliance.

## 2. Product Requirements Document (PRD)

### 2.1 Problem statement

Healthcare systems from different vendors must share patient identity, clinical measurements and medical images. They do this with standards: HL7 v2 messages (older, widespread, pipe-delimited text), HL7 FHIR (modern, JSON over REST) and DICOM (medical image files and metadata). Learners rarely get to see all three working on one patient record. This project provides that view in a small, understandable system.

### 2.2 Goals

- G1: Manage a synthetic patient record that can be created and updated through a REST API, a FHIR API and HL7 v2 messages.
- G2: Store and display clinical observations received as FHIR Observation resources.
- G3: Read DICOM files with DCMTK, extract study metadata and link it to a patient.
- G4: Record every integration event in a log that can be viewed.
- G5: Present the data in a simple web dashboard.

### 2.3 Non-goals

The following are out of scope and are not added without a new ADR (see `02-architecture.md`): real patient data, authentication and user roles, multi-user concurrency, microservices, message brokers, caching layers, cloud hosting, containers or orchestration, full FHIR profile validation, a complete FHIR server (search parameters beyond those listed, history, batch bundles), DICOM image viewing or pixel processing, PACS-grade storage, and HL7 acknowledgement modes beyond the simple ACK described in `03-data-model-and-api.md`.

### 2.4 Users and personas

| Persona | Description | Main needs |
|---|---|---|
| Registration clerk (simulated) | Creates and updates patient demographics, mostly via HL7 v2 from a registration system | Patient appears and updates correctly |
| Clinician (simulated) | Views a patient with measurements and imaging | One page per patient with observations and studies |
| Integration analyst (the author) | Sends messages and files, checks what happened | Clear logs, clear error messages |

There is no login. The application assumes a single trusted local user.

### 2.5 Functional requirements

Priority uses MoSCoW: Must, Should, Could. Could items are stretch goals and are not required for the project to be complete.

**Patient management**

| ID | Requirement | Priority |
|---|---|---|
| FR-01 | Create a patient with MRN, family name, given name, birth date and gender | Must |
| FR-02 | List patients and get one patient by id | Must |
| FR-03 | Update a patient | Must |
| FR-04 | Delete a patient (only if it has no observations or studies) | Should |
| FR-05 | Reject duplicate MRN with a clear error | Must |

**HL7 FHIR**

| ID | Requirement | Priority |
|---|---|---|
| FR-10 | Create a Patient from a FHIR Patient JSON resource at `POST /fhir/Patient`, returning 201 and a Location header | Must |
| FR-11 | Read a Patient as FHIR JSON at `GET /fhir/Patient/{id}` | Must |
| FR-12 | Update a Patient at `PUT /fhir/Patient/{id}` | Must |
| FR-13 | Search patients by family name or identifier at `GET /fhir/Patient` | Should |
| FR-14 | Create an Observation linked to a patient at `POST /fhir/Observation` | Must |
| FR-15 | Read an Observation and search by patient at `GET /fhir/Observation?patient={id}` | Must |
| FR-16 | Validate incoming resources against the simple rules in `03-data-model-and-api.md` section 3.2 and return a FHIR OperationOutcome with status 400 on failure | Must |

**HL7 v2**

| ID | Requirement | Priority |
|---|---|---|
| FR-20 | Accept an HL7 v2 message as plain text at `POST /api/hl7/messages` | Must |
| FR-21 | Parse the MSH, PID and PV1 segments of ADT^A04 and ADT^A08 messages | Must |
| FR-22 | ADT^A04 creates a patient; ADT^A08 updates an existing patient | Must |
| FR-23 | Return an HL7 ACK message: AA on success, AE when the message is valid but cannot be applied, AR when it cannot be parsed | Must |
| FR-24 | Receive messages over MLLP (TCP) on a configurable port | Could |

**DICOM**

| ID | Requirement | Priority |
|---|---|---|
| FR-30 | Upload a DICOM file at `POST /api/dicom/upload` | Must |
| FR-31 | Run DCMTK on the file and extract the tags listed in `03-data-model-and-api.md` section 3.3 | Must |
| FR-32 | Store study metadata and link it to a patient by matching DICOM PatientID to patient MRN; if no match, store it unlinked and flag it | Must |
| FR-33 | List studies and get one study with its metadata | Must |
| FR-34 | Reject files that are not valid DICOM with a clear error | Must |
| FR-35 | Receive DICOM over the network using the DCMTK `storescp` tool | Could |

**Logging**

| ID | Requirement | Priority |
|---|---|---|
| FR-40 | Write one log record for every FHIR, HL7 v2 and DICOM operation, success or failure | Must |
| FR-41 | List logs, filtered by source and status | Must |

**Frontend**

| ID | Requirement | Priority |
|---|---|---|
| FR-50 | Patient list page with create and edit forms | Must |
| FR-51 | Patient detail page showing demographics, observations and imaging studies | Must |
| FR-52 | Imaging studies page showing extracted DICOM metadata, with upload | Must |
| FR-53 | Integration log page with filters | Must |
| FR-54 | Page to paste and send an HL7 v2 message and view the ACK | Should |

### 2.6 Non-functional requirements

| ID | Requirement |
|---|---|
| NFR-01 | Runs entirely locally on Windows with Node.js, PostgreSQL and DCMTK installed; no cloud services |
| NFR-02 | A new user can run the project by following the README in under 30 minutes |
| NFR-03 | Typical API responses complete in under 500 ms on a local machine (DICOM upload excluded) |
| NFR-04 | Only synthetic patient data and synthetic sample DICOM files are used |
| NFR-05 | All errors return a consistent JSON error body (FHIR routes use OperationOutcome) |
| NFR-06 | Parsers and validators have at least 80 percent line coverage from automated tests |
| NFR-07 | The code compiles with TypeScript strict mode and passes the linter with no errors |
| NFR-08 | Configuration (database URL, ports, DCMTK path) comes from environment variables, never from hard-coded values |
| NFR-09 | No new third-party dependency is added without an entry in the dependency list in `05-engineering-guide.md` |

### 2.7 The end-to-end integration scenario

This scenario defines what Phase 6 delivers and is the main acceptance test for the whole project.

1. Send an HL7 v2 ADT^A04 message for synthetic patient MRN `MRN0001`. A patient is created and the response is an ACK with AA.
2. Call `GET /fhir/Patient/{id}`. The same patient is returned as a FHIR Patient resource.
3. Post a FHIR Observation (for example a body weight) for that patient. It is stored and linked.
4. Upload a DICOM file whose PatientID is `MRN0001`. DCMTK extracts the metadata and the study is linked to the patient.
5. Send an HL7 v2 ADT^A08 message that changes the patient's family name. The FHIR Patient read now shows the new name.
6. Open the dashboard. The patient detail page shows the updated demographics, the observation and the study. The log page shows every step above in order.
7. Repeat step 1 with the same MRN. The response is an ACK with AE and the log records the failure.

### 2.8 Assumptions

- A single patient identifier (the MRN) is shared by all three standards. In real systems identity matching is much harder; this is a deliberate simplification (ADR-007).
- Sample DICOM files can be edited with the DCMTK tool `dcmodify` so that their PatientID matches a synthetic MRN.
- The author has or can install Node.js LTS, PostgreSQL, Git and DCMTK on Windows.

### 2.9 Release scope

Version 1.0 contains every Must and Should requirement. Could requirements (FR-24, FR-35) are implemented only after 1.0 is tagged and only if the author chooses to continue.

## 3. Glossary

| Term | Meaning |
|---|---|
| ADT | Admit, Discharge, Transfer: a family of HL7 v2 messages about patient registration and movement |
| ADT^A04 | Register a patient |
| ADT^A08 | Update patient information |
| ACK | HL7 v2 acknowledgement message sent back to the sender |
| DCMTK | DICOM Toolkit: open-source C++ library and command-line tools for DICOM |
| DICOM | Standard for medical images and their metadata |
| dcmdump | DCMTK tool that prints the contents of a DICOM file |
| FHIR | Fast Healthcare Interoperability Resources: HL7's modern JSON and REST standard |
| MLLP | Minimal Lower Layer Protocol: the simple framing used to send HL7 v2 over TCP |
| MRN | Medical Record Number: a patient identifier inside one organization |
| MSH, PID, PV1 | HL7 v2 segments: message header, patient identification, patient visit |
| Observation | FHIR resource for a measurement or finding, such as weight or blood pressure |
| OperationOutcome | FHIR resource used to report errors |
| PACS | Picture Archiving and Communication System: where hospitals store images |
| PHI | Protected health information: real patient data that must never appear in this project |
| Segment | One line of an HL7 v2 message, with fields separated by a pipe character and components by a caret |
| SCP / SCU | DICOM roles: Service Class Provider (receiver) and User (sender) |
| Study / Series / Instance | DICOM hierarchy: a study contains series, a series contains images |
| Tag | A DICOM data element identified by a pair of hex numbers such as (0010,0010) |
