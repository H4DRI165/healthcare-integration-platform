import { useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { listObservations } from "../api/observations";
import type { Observation } from "../api/observations";
import { getPatient } from "../api/patients";
import { listPatientStudies } from "../api/studies";
import { PageHeader } from "../components/PageHeader";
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
    return (
      <p className="state" role="status">
        Loading patient record…
      </p>
    );
  }
  if (result.kind === "error") {
    return (
      <p className="state state-error" role="alert">
        {result.message}
      </p>
    );
  }
  const [patient, observations, studies] = result.data;

  return (
    <>
      <PageHeader
        eyebrow={`PATIENT RECORD · ${patient.mrn}`}
        title={`${patient.familyName}, ${patient.givenName}`}
        description="Connected clinical observations and imaging associated with this identity."
        action={
          <Link className="button button-secondary" to={`/patients/${id}/edit`}>
            Edit patient
          </Link>
        }
      />
      <section className="panel patient-summary">
        <div className="section-heading">
          <div>
            <p className="eyebrow">DEMOGRAPHICS</p>
            <h2>Patient information</h2>
          </div>
          <span className="source-tag tag-api">MRN matched</span>
        </div>
        <dl className="facts facts-grid">
          <div>
            <dt>Medical record number</dt>
            <dd className="value-mono">{patient.mrn}</dd>
          </div>
          <div>
            <dt>Date of birth</dt>
            <dd>{patient.birthDate}</dd>
          </div>
          <div>
            <dt>Administrative gender</dt>
            <dd className="capitalize">{patient.gender}</dd>
          </div>
        </dl>
      </section>

      <section className="panel data-panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">FHIR</p>
            <h2>Observations</h2>
          </div>
          <span className="source-tag tag-fhir">FHIR</span>
        </div>
        {observations.length === 0 ? (
          <p className="empty-state">
            No observations are associated with this patient.
          </p>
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
      </section>

      <section className="panel data-panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">DICOM</p>
            <h2>Imaging studies</h2>
          </div>
          <span className="source-tag tag-dicom">DICOM</span>
        </div>
        {studies.length === 0 ? (
          <p className="empty-state">
            No imaging studies linked to MRN {patient.mrn}.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Modality</th>
                  <th>Description</th>
                  <th>Study instance UID</th>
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
      </section>
    </>
  );
}

export function PatientDetailPage() {
  const { id = "" } = useParams();
  return <PatientDetail key={id} id={id} />;
}
