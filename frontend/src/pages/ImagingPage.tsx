import { useState } from "react";
import { Link } from "react-router-dom";
import { isRecord } from "../api/client";
import { listStudies } from "../api/studies";
import type { Study } from "../api/studies";
import { StudyUpload } from "../components/StudyUpload";
import { useLoad } from "../hooks/useLoad";

// Names for the tags the API extracts (docs/03, section 3.3).
const TAG_NAMES: Record<string, string> = {
  "00080020": "StudyDate",
  "00080060": "Modality",
  "00081030": "StudyDescription",
  "00100010": "PatientName",
  "00100020": "PatientID",
  "00100030": "PatientBirthDate",
  "00100040": "PatientSex",
  "0020000D": "StudyInstanceUID",
};

// A DCMTK element is { vr, Value: [...] }; person names are objects.
function tagValue(element: unknown): string {
  if (!isRecord(element) || !Array.isArray(element.Value)) {
    return "Empty";
  }
  return element.Value.map((value: unknown) =>
    isRecord(value) ? String(value.Alphabetic) : String(value),
  ).join(", ");
}

function Metadata({ metadata }: { metadata: Study["metadata"] }) {
  return (
    <details>
      <summary>Show tags</summary>
      <dl className="facts">
        {Object.entries(metadata).map(([tag, element]) => (
          <div key={tag} className="facts-row">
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

  if (studies.kind === "loading") {
    return <p role="status">Loading studies</p>;
  }
  if (studies.kind === "error") {
    return (
      <p className="error" role="alert">
        {studies.message}
      </p>
    );
  }
  if (studies.data.length === 0) {
    return <p>No studies yet. Upload a DICOM file above.</p>;
  }
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Patient</th>
            <th>Date</th>
            <th>Modality</th>
            <th>Description</th>
            <th>Metadata</th>
          </tr>
        </thead>
        <tbody>
          {studies.data.map((study) => (
            <tr key={study.id}>
              <td>
                {study.patientId === null ? (
                  <span className="error">
                    Not linked ({study.dicomPatientId ?? "no PatientID"})
                  </span>
                ) : (
                  <Link to={`/patients/${String(study.patientId)}`}>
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
  // A new key remounts the list, which loads it again after an upload.
  const [version, setVersion] = useState(0);

  return (
    <>
      <h1>
        Imaging studies <span className="tag tag-dicom">DICOM</span>
      </h1>
      <StudyUpload
        onUploaded={() => {
          setVersion((current) => current + 1);
        }}
      />
      <h2>Stored studies</h2>
      <StudyList key={version} />
    </>
  );
}
