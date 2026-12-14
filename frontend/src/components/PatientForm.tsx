import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError } from "../api/client";
import type { FieldIssue } from "../api/client";
import { savePatient } from "../api/patients";
import type { PatientValues } from "../api/patients";

const TEXT_FIELDS = [
  { name: "mrn", label: "MRN", type: "text" },
  { name: "familyName", label: "Family name", type: "text" },
  { name: "givenName", label: "Given name", type: "text" },
  { name: "birthDate", label: "Birth date", type: "date" },
] as const;

const GENDERS = ["male", "female", "other", "unknown"];

interface Props {
  id?: string;
  initial: PatientValues;
}

export function PatientForm({ id, initial }: Props) {
  const navigate = useNavigate();
  const [values, setValues] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [issues, setIssues] = useState<FieldIssue[]>([]);

  function change(name: keyof PatientValues, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function save() {
    setSaving(true);
    setError("");
    setIssues([]);
    try {
      await savePatient(id, values);
      await navigate("/patients");
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Could not save.");
      setIssues(caught instanceof ApiError ? caught.issues : []);
      setSaving(false);
    }
  }

  function issueFor(name: keyof PatientValues) {
    const issue = issues.find((item) => item.field === name);
    return issue && <span className="error">{issue.message}</span>;
  }

  return (
    <form
      className="form"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      {error !== "" && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {TEXT_FIELDS.map((field) => (
        <label key={field.name}>
          {field.label}
          <input
            type={field.type}
            value={values[field.name]}
            onChange={(event) => {
              change(field.name, event.target.value);
            }}
          />
          {issueFor(field.name)}
        </label>
      ))}
      <label>
        Gender
        <select
          value={values.gender}
          onChange={(event) => {
            change("gender", event.target.value);
          }}
        >
          <option value="">Select gender</option>
          {GENDERS.map((gender) => (
            <option key={gender} value={gender}>
              {gender}
            </option>
          ))}
        </select>
        {issueFor("gender")}
      </label>
      <div className="actions">
        <button type="submit" disabled={saving}>
          {saving ? "Saving" : "Save patient"}
        </button>
        <Link to="/patients">Cancel</Link>
      </div>
    </form>
  );
}
