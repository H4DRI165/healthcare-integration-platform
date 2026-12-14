import { Link } from "react-router-dom";
import { listPatients } from "../api/patients";
import { useLoad } from "../hooks/useLoad";

export function PatientsPage() {
  const patients = useLoad(listPatients);

  return (
    <>
      <h1>Patients</h1>
      <p>
        <Link to="/patients/new">Add patient</Link>
      </p>
      {patients.kind === "loading" && <p role="status">Loading patients</p>}
      {patients.kind === "error" && (
        <p className="error" role="alert">
          {patients.message}
        </p>
      )}
      {patients.kind === "ready" && patients.data.length === 0 && (
        <p>No patients yet. Add one here or send an ADT^A04 message.</p>
      )}
      {patients.kind === "ready" && patients.data.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>MRN</th>
                <th>Family name</th>
                <th>Given name</th>
                <th>Birth date</th>
                <th>Gender</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {patients.data.map((patient) => (
                <tr key={patient.id}>
                  <td>
                    <Link to={`/patients/${String(patient.id)}`}>
                      {patient.mrn}
                    </Link>
                  </td>
                  <td>{patient.familyName}</td>
                  <td>{patient.givenName}</td>
                  <td>{patient.birthDate}</td>
                  <td>{patient.gender}</td>
                  <td>
                    <Link to={`/patients/${String(patient.id)}/edit`}>
                      Edit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
