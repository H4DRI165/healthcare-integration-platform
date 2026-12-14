# Frontend Smoke Checklist

Part of the Healthcare Integration Platform documentation set. See `00-index-and-roadmap.md` for the index.

## Prepare

Reset the database as described in `07-end-to-end-checklist.md` (this deletes all data in `hip_dev`). Start the API and the frontend, then run the end-to-end collection from the repository root.

## Checks

| # | Action | Expected | Result |
|---|---|---|---|
| 1 | Open `http://localhost:5173` | Patient list; header shows API and database connected | |
| 2 | Open patient `MRN0001` | Name Lim, Mei; one body weight of 68.5 kg; one CT study | |
| 3 | Open the integration log | Eight rows; the newest is an HL7V2 ERROR | |
| 4 | Filter by source DICOM, then by status ERROR | Only matching rows | |
| 5 | Add a patient, then add the same MRN again | Saved once; duplicate MRN message | |
| 6 | Save an empty patient form | An error under each field | |
| 7 | Edit a patient's family name | List shows the new name | |
| 8 | Upload `samples/dicom/mr-study.dcm` | Stored, shown as not linked | |
| 9 | Upload `samples/fhir/patient.json` | Not a DICOM file error | |
| 10 | Send the A04 sample from Send HL7 | ACK AE | |
| 11 | Open `/patients/999` and `/nope` | Not found message on both | |
| 12 | Stop the API and reload each page | A "cannot reach the API" message; no blank page | |

## Screenshots

Saved in `docs/images/`, synthetic data only: `patients.png`, `patient-detail.png`, `patient-form-errors.png`, `imaging.png`, `log.png`, `hl7-ack.png`.