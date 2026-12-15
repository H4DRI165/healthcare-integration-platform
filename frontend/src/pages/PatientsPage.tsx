import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { listPatients } from "../api/patients";
import { PageHeader } from "../components/PageHeader";
import { useLoad } from "../hooks/useLoad";

export function PatientsPage() {
  const patients = useLoad(listPatients);
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    if (patients.kind !== "ready") return [];
    const normalized = query.trim().toLocaleLowerCase();
    return normalized === ""
      ? patients.data
      : patients.data.filter((patient) =>
          `${patient.mrn} ${patient.familyName} ${patient.givenName}`
            .toLocaleLowerCase()
            .includes(normalized),
        );
  }, [patients, query]);

  return (
    <>
      <PageHeader
        eyebrow="PATIENT REGISTRY"
        title="Patients"
        description="Manage patient identities shared across connected clinical systems."
        action={
          <Link className="button" to="/patients/new">
            Add patient
          </Link>
        }
      />
      <section className="panel" aria-label="Patient records">
        <div className="panel-toolbar">
          <div>
            <h2>Patient records</h2>
            <p>Directory and demographic details</p>
          </div>
          {patients.kind === "ready" && patients.data.length > 0 && (
            <label className="search-field">
              <span className="sr-only">Search patients</span>
              <input
                type="search"
                placeholder="Search MRN or name"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
          )}
        </div>
        {patients.kind === "loading" && (
          <p className="state" role="status">
            Loading patient records…
          </p>
        )}
        {patients.kind === "error" && (
          <p className="state state-error" role="alert">
            {patients.message}
          </p>
        )}
        {patients.kind === "ready" && patients.data.length === 0 && (
          <p className="empty-state">
            No patients yet. Add one here or send an ADT^A04 message.
          </p>
        )}
        {patients.kind === "ready" &&
          patients.data.length > 0 &&
          filtered.length === 0 && (
            <p className="empty-state">No patients match “{query}”.</p>
          )}
        {patients.kind === "ready" && filtered.length > 0 && (
          <div className="table-wrap">
            <table className="patient-table">
              <thead>
                <tr>
                  <th>Medical record number</th>
                  <th>Family name</th>
                  <th>Given name</th>
                  <th>Birth date</th>
                  <th>Gender</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((patient) => (
                  <tr key={patient.id}>
                    <td>
                      <Link
                        className="mrn-link"
                        to={`/patients/${String(patient.id)}`}
                      >
                        {patient.mrn}
                      </Link>
                    </td>
                    <td>{patient.familyName}</td>
                    <td>{patient.givenName}</td>
                    <td>{patient.birthDate}</td>
                    <td className="capitalize">{patient.gender}</td>
                    <td>
                      <Link
                        className="text-action"
                        to={`/patients/${String(patient.id)}/edit`}
                      >
                        Edit
                      </Link>
                    </td>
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
