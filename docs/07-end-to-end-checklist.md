# End-to-end Checklist

Part of the Healthcare Integration Platform documentation set. See `00-index-and-roadmap.md` for the index.

This checklist runs the scenario in `01-charter-and-prd.md` section 2.7. The executable version is `postman/e2e-scenario.postman_collection.json`.

## Prepare a clean database

Warning: the first command permanently deletes all data in `hip_dev`. Stop the API first.

```powershell
psql -U postgres -c "DROP DATABASE hip_dev;"
psql -U postgres -c "CREATE DATABASE hip_dev;"
cd backend
npm run migrate
npm run dev
```
Also delete the files in `backend/storage`, so stored DICOM copies match the empty `imaging_studies` table.

## Run

From the repository root, in a second terminal:

```powershell
npx newman run postman/e2e-scenario.postman_collection.json -e postman/local.postman_environment.json
```

## Steps

| Step | Action | Expected | Result |
|---|---|---|---|
| 0 | Check health and empty tables | Database ok; no patients, studies or logs | Passed |
| 1 | Send ADT^A04 for `MRN0001` | ACK AA; one patient | Passed |
| 2 | `GET /fhir/Patient/{id}` | Same patient as FHIR JSON | Passed |
| 3 | `POST /fhir/Observation` (body weight) | 201; linked to the patient | Passed |
| 4 | Upload `samples/dicom/ct-study.dcm` | 201; linked by MRN | Passed |
| 5 | Send ADT^A08 with family name Lim | ACK AA; FHIR read shows Lim | Passed |
| 6 | Read demographics, observations, studies and logs through the API | Updated data; seven log rows in step order | Passed |
| 7 | Repeat step 1 | ACK AE; error row logged; patient unchanged | Passed |

Step 6 was verified through the API in Phase 6. The dashboard view passed in Phase 7 (see `08-frontend-smoke-checklist.md`).