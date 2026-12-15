import { useState } from "react";
import { Link } from "react-router-dom";
import { isRecord } from "../api/client";
import { listStudies } from "../api/studies";
import type { Study } from "../api/studies";
import { PageHeader } from "../components/PageHeader";
import { StudyUpload } from "../components/StudyUpload";
import { useLoad } from "../hooks/useLoad";

const TAG_NAMES: Record<string, string> = {
  "00080020": "Study date",
  "00080060": "Modality",
  "00081030": "Description",
  "00100010": "Patient name",
  "00100020": "Patient ID",
  "00100030": "Birth date",
  "00100040": "Patient sex",
  "0020000D": "Study instance UID",
};

function tagValue(element: unknown): string {
  if (!isRecord(element) || !Array.isArray(element.Value)) return "Empty";
  return element.Value.map((value: unknown) =>
    isRecord(value) ? String(value.Alphabetic) : String(value),
  ).join(", ");
}

function Metadata({ metadata }: { metadata: Study["metadata"] }) {
  return (
    <details className="metadata-details">
      <summary>View tags</summary>
      <dl className="facts metadata-facts">
        {Object.entries(metadata).map(([tag, element]) => (
          <div key={tag}>
            <dt>{TAG_NAMES[tag] ?? tag}</dt>
            <dd>{tagValue(element)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function StudyList() {
  const studies = useLoad(listStudies);
  if (studies.kind === "loading")
    return (
      <p className="state" role="status">
        Loading imaging studies…
      </p>
    );
  if (studies.kind === "error")
    return (
      <p className="state state-error" role="alert">
        {studies.message}
      </p>
    );
  if (studies.data.length === 0)
    return (
      <p className="empty-state">
        No imaging studies yet. Upload a DICOM file to begin.
      </p>
    );
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Patient association</th>
            <th>Study date</th>
            <th>Modality</th>
            <th>Description</th>
            <th>Study metadata</th>
          </tr>
        </thead>
        <tbody>
          {studies.data.map((study) => (
            <tr key={study.id}>
              <td>
                {study.patientId === null ? (
                  <span className="status-badge status-warning">
                    Not linked · {study.dicomPatientId ?? "no PatientID"}
                  </span>
                ) : (
                  <Link
                    className="mrn-link"
                    to={`/patients/${String(study.patientId)}`}
                  >
                    {study.dicomPatientId ?? "View patient"}
                  </Link>
                )}
              </td>
              <td>{study.studyDate ?? "Not recorded"}</td>
              <td>{study.modality ?? "Not recorded"}</td>
              <td>{study.studyDescription ?? "Not recorded"}</td>
              <td>
                <Metadata metadata={study.metadata} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ImagingPage() {
  const [version, setVersion] = useState(0);
  return (
    <>
      <PageHeader
        eyebrow="IMAGING INTEROPERABILITY"
        title="Imaging studies"
        description="Review DICOM studies, patient linkage and extracted study metadata."
      />
      <section className="panel upload-panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">DICOM INGESTION</p>
            <h2>Upload a study</h2>
          </div>
          <span className="source-tag tag-dicom">DICOM</span>
        </div>
        <p className="panel-copy">
          Metadata is extracted and matched to a patient using the DICOM Patient
          ID and MRN.
        </p>
        <StudyUpload
          onUploaded={() => {
            setVersion((current) => current + 1);
          }}
        />
      </section>
      <section className="panel data-panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">ARCHIVE</p>
            <h2>Stored studies</h2>
          </div>
        </div>
        <StudyList key={version} />
      </section>
    </>
  );
}
