import { useCallback } from "react";
import { useParams } from "react-router-dom";
import { getPatient } from "../api/patients";
import { PatientForm } from "../components/PatientForm";
import { useLoad } from "../hooks/useLoad";

const EMPTY = {
  mrn: "",
  familyName: "",
  givenName: "",
  birthDate: "",
  gender: "",
};

function EditPatient({ id }: { id: string }) {
  const load = useCallback(
    (signal: AbortSignal) => getPatient(id, signal),
    [id],
  );
  const patient = useLoad(load);

  if (patient.kind === "loading") {
    return <p role="status">Loading patient</p>;
  }
  if (patient.kind === "error") {
    return (
      <p className="error" role="alert">
        {patient.message}
      </p>
    );
  }
  return <PatientForm id={id} initial={patient.data} />;
}

export function PatientFormPage() {
  const { id } = useParams();

  return (
    <>
      <h1>{id === undefined ? "Add patient" : "Edit patient"}</h1>
      {id === undefined ? (
        <PatientForm initial={EMPTY} />
      ) : (
        <EditPatient key={id} id={id} />
      )}
    </>
  );
}
