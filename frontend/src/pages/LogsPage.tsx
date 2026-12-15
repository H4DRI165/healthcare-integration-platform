import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { listLogs } from "../api/logs";
import type { LogFilter } from "../api/logs";
import { PageHeader } from "../components/PageHeader";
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
    return (
      <p className="state" role="status">
        Loading integration events…
      </p>
    );
  }
  if (logs.kind === "error") {
    return (
      <p className="state state-error" role="alert">
        {logs.message}
      </p>
    );
  }
  if (logs.data.length === 0) {
    return <p className="empty-state">No log events match these filters.</p>;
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
              <td className="timestamp">
                <time dateTime={entry.createdAt}>
                  {entry.createdAt.slice(0, 19).replace("T", " ")} UTC
                </time>
              </td>
              <td>
                <span
                  className={`source-tag tag-${entry.source.toLowerCase()}`}
                >
                  {entry.source}
                </span>
              </td>
              <td>{entry.action}</td>
              <td>
                <span
                  className={`status-badge ${entry.status === "ERROR" ? "status-error" : "status-success"}`}
                >
                  {entry.status}
                </span>
              </td>
              <td>
                {entry.patientId !== null && (
                  <Link
                    className="mrn-link"
                    to={`/patients/${String(entry.patientId)}`}
                  >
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
      <PageHeader
        eyebrow="OPERATIONS"
        title="Integration log"
        description="Inspect recent interoperability activity across connected standards."
      />
      <section className="panel filters-panel">
        <div className="filters-heading">
          <div>
            <h2>Event filters</h2>
            <p>Newest first · maximum 100 events</p>
          </div>
          <button
            className="button button-secondary"
            type="button"
            onClick={() => {
              setVersion((current) => current + 1);
            }}
          >
            Refresh events
          </button>
        </div>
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
        </div>
      </section>
      {/* A new key remounts the table, so it shows loading and fetches again. */}
      <section className="panel data-panel log-panel">
        <LogTable
          key={`${source}-${status}-${String(version)}`}
          source={source}
          status={status}
        />
      </section>
    </>
  );
}
