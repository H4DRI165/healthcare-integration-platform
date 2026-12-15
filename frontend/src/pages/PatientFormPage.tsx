import { useCallback } from "react";
import { useParams } from "react-router-dom";
import { getPatient } from "../api/patients";
import { PatientForm } from "../components/PatientForm";
import { PageHeader } from "../components/PageHeader";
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
    return (
      <p className="state" role="status">
        Loading patient record…
      </p>
    );
  }
  if (patient.kind === "error") {
    return (
      <p className="state state-error" role="alert">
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
      <PageHeader
        eyebrow="PATIENT REGISTRY"
        title={id === undefined ? "Register patient" : "Edit patient"}
        description={
          id === undefined
            ? "Create a patient identity for use across integrations."
            : "Update demographic details for this patient record."
        }
      />
      {id === undefined ? (
        <section className="panel form-panel">
          <PatientForm initial={EMPTY} />
        </section>
      ) : (
        <section className="panel form-panel">
          <EditPatient key={id} id={id} />
        </section>
      )}
    </>
  );
}
