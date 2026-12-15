# Learning Notes

Version 0.5 | 15 December 2026 | Status: Complete (drafted in sub-phase 8.5)

Part of the Healthcare Integration Platform documentation set. See `00-index-and-roadmap.md` for the index.

My notes from building this project. I wrote down what I learned, the problems I faced and things I want to remember for future reference.

## Phase 1: Environment

- **What I set up and what went wrong:** Installed Node.js, npm, Git, PostgreSQL, Postman and DCMTK 3.7.1. I also added the DCMTK `bin` folder to PATH so I could run `dcmdump` and `dcm2json` from any terminal. One issue I had was with PowerShell when counting GitHub issues through a JSON pipeline. It kept showing 1 instead of 28. Took me a while to figure out that it was just how the pipeline output was being handled.

- **Commands worth remembering:**

```bash
node -v
npm -v
git --version
psql --version
psql -U postgres -c "CREATE DATABASE hip_dev;"
dcmdump --version
```

## Phase 3: HL7 FHIR

- **What a FHIR resource is:** A FHIR resource is a JSON object representing something in healthcare, such as a Patient or Observation. The `resourceType` field tells us which resource it is. The same structure is used when sending data to the API and when receiving a response.

- **How a Patient resource differs from my database row:** My database table is much simpler. It stores patient information in flat columns using snake_case, while FHIR uses camelCase and nested structures. For example, `identifier` and `name` are arrays, so they can contain multiple values. In my project, I only take the first identifier and first name, then save the relevant fields (MRN, family name, given name, gender and birth date). Other fields are ignored for now (ADR-006).

- **OperationOutcome:** FHIR has its own format for error responses called OperationOutcome. I use this for failed `/fhir` requests instead of the usual error response from my API. It includes the issue severity, error code and a readable message in `diagnostics`. My implementation returns HTTP 400 for these errors.

- **Mistakes I made:** I initially used `Patient/MRN0001` for `subject.reference`. This was wrong because my project uses the database ID for FHIR references, such as `Patient/1`. The MRN is only used to look up the patient (see `03-data-model-and-api.md`). I also had to fix my handling of `name.given` because it is an array, not a string. For `birthDate`, I need to use the `YYYY-MM-DD` format.

## Phase 4: HL7 v2

- **How an HL7 message is structured:** HL7 v2 messages are plain text. Each segment is separated by a carriage return. Fields use `|`, components use `^` and repeated values use `~`. The main segments I worked with are MSH, PID and PV1. One thing I had to remember is that MSH is slightly different because the first `|` is already part of MSH-1. So MSH-9 is at index 8 when splitting the segment. For example, `Tan^Mei` in PID-5 means Tan is the family name and Mei is the given name.

- **Difference between ADT^A04 and ADT^A08:** A04 is for registering a new patient, while A08 is for updating an existing patient. In my implementation, A04 creates a new record and fails if the MRN already exists. A08 looks for an existing MRN and updates that patient. If the MRN cannot be found, the update fails. Both return AE because the message is valid but the operation cannot be completed.

- **What an ACK tells the sender:** An ACK is the response sent back after processing an HL7 message. I implemented three possible results:
  - AA: Message accepted and applied.
  - AE: Message understood but could not be applied.
  - AR: Message could not be processed or is unsupported.

  MSA-2 contains the original control ID from MSH-10 so the sender knows which message the ACK belongs to. I also return HTTP 200 for all three ACK results because the actual processing status is included in the ACK.

- **Mistakes I made:** I found that error messages could contain `|` or `^`, which would break the ACK format. I fixed this by removing those characters before adding the error message to the ACK. I also forgot to swap the sender and receiver in the response MSH at first.

  Another issue was line endings. Windows files can use LF instead of CR, so I updated the parser to accept CR, LF and CRLF. I also found that a NUL character could cause problems when writing to the log. I now reject these messages and return AR.

## Phase 5: DICOM and DCMTK

- **What a DICOM file contains:** A DICOM file starts with a 128-byte preamble followed by the `DICM` marker. The rest contains data elements. Each element has a tag, a value representation (VR) and a value. For example, `(0010,0020)` is PatientID and `(7FE0,0010)` is Pixel Data.

- **Study, Series and Instance:** A Study contains one or more Series, and each Series contains multiple Instances. For example, a Series can represent a particular scan sequence, while an Instance represents an individual image or DICOM object. I use the Study Instance UID to identify each study in my database because it is unique.

- **Why I chose dcm2json (ADR-005):** I tried both `dcmdump` and `dcm2json` before deciding which one to use. I tested them with a DICOM file where StudyDescription was changed to `A#B]C\D`. The output from `dcmdump` was raw text, which made parsing special characters difficult. `dcm2json` handled it better by returning structured JSON with a two-item `Value` array because the backslash separates DICOM values. I decided to use `dcm2json` because it was easier to work with in my project.

  I also used `execFile` with an argument array instead of running a shell command. This avoids passing the file path through shell command parsing.

- **Mistakes I made:** One thing I missed initially was the size of the JSON output. `dcm2json` converts pixel data into base64, so the output can be around 4/3 the original file size. This caused a potential `maxBuffer` issue for larger uploads. I fixed it by calculating the buffer size based on `UPLOAD_MAX_MB`.

  I also found that not all DICOM values are returned as strings. Person names use an object with an `Alphabetic` field, while IS and DS values can be numbers. I updated the tag reader to handle both.

  Another issue was invalid dates. For example, `20261340` is not a valid date and could cause a database error. I now check the date before saving it. If it is invalid, I store null and keep the original value in the metadata.

## Phase 6: Integration

- **How the three standards connect:** The MRN is what connects HL7 v2, FHIR and DICOM in my project. HL7 PID-3 carries the MRN when creating or updating a patient. FHIR uses the database ID as the resource ID but keeps the MRN in `identifier`. DICOM uses PatientID to identify the patient when uploading a study.

  Instead of writing separate patient lookup logic for each integration, I use the same patients service for all three. This keeps the matching logic in one place. If a DICOM upload has an MRN that does not match any patient, the study is still saved but `patient_id` remains null.

- **What real healthcare systems do differently:** My project only uses a simple MRN lookup. Real healthcare systems need something more advanced, such as a Master Patient Index (MPI), to match patients across different hospitals and organisations. They also need authentication, authorisation, audit logs and encrypted storage.

  The integration process is also more complex in real environments. HL7 v2 commonly uses MLLP, while DICOM has its own network protocols. Imaging data is usually managed through a PACS. Real systems also need to support more message types and much larger data volumes. My project does not cover all of these because the main goal is to learn how the standards work together.

- **Other problems I found:** Some requests were rejected before reaching the route handler, such as invalid JSON, oversized requests and unsupported charsets. These requests were not being logged, which caused gaps in FR-40. I fixed this by adding logging to the error middleware.

  I also found problems with `effectiveDateTime` validation. Values like `1` were accepted, and 30 February could be converted into a date in March. I updated the validation to check whether the date is actually valid.

  Lastly, my API initially rejected `application/fhir+json` and HL7 content types ending with `+er7`. I updated the content-type handling to support these formats.

## Portfolio summary

Healthcare Integration Platform is a full-stack project I built to understand how different healthcare systems exchange patient information.

The backend uses Node.js, Express and TypeScript. It handles HL7 v2 ADT messages and returns ACK responses, supports FHIR Patient and Observation resources, and processes uploaded DICOM files using DCMTK. Study metadata is saved in PostgreSQL and linked to patients using MRN. There is also a React dashboard to view patients, observations, studies and integration logs.

While building this project, I worked on HL7 v2 and DICOM parsers, FHIR API endpoints, database queries, patient matching logic and error handling. I also used `execFile` to run DCMTK tools safely from Node.js.

For testing, I used Vitest and Supertest for backend tests, and Newman for an end-to-end API scenario. The backend currently has 97.6% line coverage for parsers and validators. I also configured strict TypeScript checks and ESLint.

This is an educational project using synthetic data only. It does not have authentication and is not intended for clinical use.