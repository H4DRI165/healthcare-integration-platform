import { useState } from "react";
import { uploadStudy } from "../api/studies";
import type { Study } from "../api/studies";

function resultOf(study: Study): string {
  if (study.patientId !== null) {
    return `Study stored and linked to patient ${String(study.patientId)}.`;
  }
  return study.dicomPatientId === null
    ? "Study stored but not linked: the file has no PatientID."
    : `Study stored but not linked: no patient has MRN ${study.dicomPatientId}.`;
}

export function StudyUpload({ onUploaded }: { onUploaded: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function upload(selected: File, form: HTMLFormElement) {
    setUploading(true);
    setMessage("");
    setError("");
    try {
      setMessage(resultOf(await uploadStudy(selected)));
      setFile(null);
      form.reset();
      onUploaded();
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <form
      className="form"
      onSubmit={(event) => {
        event.preventDefault();
        if (file !== null) {
          void upload(file, event.currentTarget);
        }
      }}
    >
      <label>
        DICOM file
        <input
          type="file"
          accept=".dcm,application/dicom"
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null);
          }}
        />
      </label>
      <div className="actions">
        <button type="submit" disabled={file === null || uploading}>
          {uploading ? "Uploading" : "Upload study"}
        </button>
      </div>
      {message !== "" && (
        <p className="state state-success" role="status">
          {message}
        </p>
      )}
      {error !== "" && (
        <p className="state state-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
