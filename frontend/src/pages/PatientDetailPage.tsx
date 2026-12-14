import { useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { listObservations } from "../api/observations";
import type { Observation } from "../api/observations";
import { getPatient } from "../api/patients";
import { listPatientStudies } from "../api/studies";
import { useLoad } from "../hooks/useLoad";

function valueOf(item: Observation): string {
  if (item.valueNumber !== null) {
    return `${String(item.valueNumber)} ${item.valueUnit ?? ""}`;
  }
  return item.valueText ?? "";
}

// Shown in UTC so a date never shifts with the browser's time zone.
function timeOf(value: string | null): string {
  return value === null
    ? "Not recorded"
    : `${value.slice(0, 16).replace("T", " ")} UTC`;
}

function PatientDetail({ id }: { id: string }) {
  const load = useCallback(
    (signal: AbortSignal) =>
      Promise.all([
        getPatient(id, signal),
        listObservations(id, signal),
        listPatientStudies(id, signal),
      ]),
    [id],
  );
  const result = useLoad(load);

  if (result.kind === "loading") {
    return <p role="status">Loading patient</p>;
  }
  if (result.kind === "error") {
    return (
      <p className="error" role="alert">
        {result.message}
      </p>
    );
  }
  const [patient, observations, studies] = result.data;

  return (
    <>
      <h1>
        {patient.familyName}, {patient.givenName}
      </h1>
      <dl className="facts">
        <dt>MRN</dt>
        <dd>{patient.mrn}</dd>
        <dt>Birth date</dt>
        <dd>{patient.birthDate}</dd>
        <dt>Gender</dt>
        <dd>{patient.gender}</dd>
      </dl>
      <p>
        <Link to={`/patients/${id}/edit`}>Edit patient</Link>
      </p>

      <h2>
        Observations <span className="tag tag-fhir">FHIR</span>
      </h2>
      {observations.length === 0 ? (
        <p>No observations. Post a FHIR Observation for this patient.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Measurement</th>
                <th>Value</th>
                <th>Taken</th>
              </tr>
            </thead>
            <tbody>
              {observations.map((item) => (
                <tr key={item.id}>
                  <td>{item.display ?? item.code}</td>
                  <td>{valueOf(item)}</td>
                  <td>{timeOf(item.effectiveAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2>
        Imaging studies <span className="tag tag-dicom">DICOM</span>
      </h2>
      {studies.length === 0 ? (
        <p>No studies. Upload a DICOM file with PatientID {patient.mrn}.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Modality</th>
                <th>Description</th>
                <th>Study UID</th>
              </tr>
            </thead>
            <tbody>
              {studies.map((study) => (
                <tr key={study.id}>
                  <td>{study.studyDate ?? "Not recorded"}</td>
                  <td>{study.modality ?? "Not recorded"}</td>
                  <td>{study.studyDescription ?? "Not recorded"}</td>
                  <td>{study.studyInstanceUid}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function PatientDetailPage() {
  const { id = "" } = useParams();
  return <PatientDetail key={id} id={id} />;
}
