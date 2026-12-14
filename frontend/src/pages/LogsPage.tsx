import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { listLogs } from "../api/logs";
import type { LogFilter } from "../api/logs";
import { useLoad } from "../hooks/useLoad";

const SOURCES = ["API", "FHIR", "HL7V2", "DICOM"];
const STATUSES = ["SUCCESS", "ERROR"];

function LogTable({ source, status }: LogFilter) {
  const load = useCallback(
    (signal: AbortSignal) => listLogs({ source, status }, signal),
    [source, status],
  );
  const logs = useLoad(load);

  if (logs.kind === "loading") {
    return <p role="status">Loading log</p>;
  }
  if (logs.kind === "error") {
    return (
      <p className="error" role="alert">
        {logs.message}
      </p>
    );
  }
  if (logs.data.length === 0) {
    return <p>No log rows match these filters.</p>;
  }
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Time (UTC)</th>
            <th>Source</th>
            <th>Action</th>
            <th>Status</th>
            <th>Patient</th>
            <th>Message</th>
          </tr>
        </thead>
        <tbody>
          {logs.data.map((entry) => (
            <tr key={entry.id}>
              <td>{entry.createdAt.slice(0, 19).replace("T", " ")}</td>
              <td>
                <span className={`tag tag-${entry.source.toLowerCase()}`}>
                  {entry.source}
                </span>
              </td>
              <td>{entry.action}</td>
              <td className={entry.status === "ERROR" ? "error" : undefined}>
                {entry.status}
              </td>
              <td>
                {entry.patientId !== null && (
                  <Link to={`/patients/${String(entry.patientId)}`}>
                    {entry.patientId}
                  </Link>
                )}
              </td>
              <td>
                {entry.message}
                {entry.rawPayload !== null && (
                  <details>
                    <summary>Raw payload</summary>
                    {/* HL7 ends segments with CR, which HTML does not break on. */}
                    <pre className="raw">
                      {entry.rawPayload.replace(/\r\n?/g, "\n")}
                    </pre>
                  </details>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FilterSelect(props: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label>
      {props.label}{" "}
      <select
        value={props.value}
        onChange={(event) => {
          props.onChange(event.target.value);
        }}
      >
        <option value="">All</option>
        {props.options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

export function LogsPage() {
  const [source, setSource] = useState("");
  const [status, setStatus] = useState("");
  const [version, setVersion] = useState(0);

  return (
    <>
      <h1>Integration log</h1>
      <div className="filters">
        <FilterSelect
          label="Source"
          value={source}
          options={SOURCES}
          onChange={setSource}
        />
        <FilterSelect
          label="Status"
          value={status}
          options={STATUSES}
          onChange={setStatus}
        />
        <button
          type="button"
          onClick={() => {
            setVersion((current) => current + 1);
          }}
        >
          Refresh
        </button>
      </div>
      <p>Newest first, up to 100 rows.</p>
      {/* A new key remounts the table, so it shows loading and fetches again. */}
      <LogTable
        key={`${source}-${status}-${String(version)}`}
        source={source}
        status={status}
      />
    </>
  );
}
