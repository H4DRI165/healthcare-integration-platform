import { useState } from "react";
import { sendHl7 } from "../api/hl7";
import type { Ack } from "../api/hl7";
import { PageHeader } from "../components/PageHeader";

function sample(trigger: string, controlId: string, family: string): string {
  return [
    `MSH|^~\\&|REG|HOSP|HIP|HOSP|20261212090000||ADT^${trigger}|${controlId}|P|2.5`,
    `PID|1||MRN0001^^^HOSP^MR||${family}^Mei||19900517|F`,
    "PV1|1|O",
  ].join("\n");
}

const MEANINGS: Record<string, string> = {
  AA: "Accepted: the patient was saved.",
  AE: "Error: the message was read but could not be applied.",
  AR: "Rejected: the message could not be read or is not supported.",
};

export function Hl7Page() {
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [ack, setAck] = useState<Ack | null>(null);
  const [error, setError] = useState("");

  function edit(value: string) {
    setMessage(value);
    setAck(null);
    setError("");
  }

  async function send() {
    setSending(true);
    setAck(null);
    setError("");
    try {
      setAck(await sendHl7(message));
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Could not send.");
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="MESSAGE WORKBENCH"
        title="Send HL7 v2"
        description="Submit an ADT message and inspect the application acknowledgement."
      />
      <section className="panel message-panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">INBOUND MESSAGE</p>
            <h2>Message editor</h2>
          </div>
          <span className="source-tag tag-hl7v2">HL7V2</span>
        </div>
        <p className="panel-copy">
          Use one segment per line. Sample messages are provided to explore
          supported ADT events.
        </p>
        <div className="actions">
          <button
            type="button"
            disabled={sending}
            onClick={() => {
              edit(sample("A04", "MSG00001", "Tan"));
            }}
          >
            Load A04 sample
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={() => {
              edit(sample("A08", "MSG00002", "Lim"));
            }}
          >
            Load A08 sample
          </button>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <label className="field-label" htmlFor="hl7-message">
            HL7 v2 message
          </label>
          <textarea
            id="hl7-message"
            rows={11}
            wrap="off"
            spellCheck={false}
            disabled={sending}
            value={message}
            onChange={(event) => {
              edit(event.target.value);
            }}
          />
          <div className="actions">
            <button type="submit" disabled={sending || message.trim() === ""}>
              {sending ? "Sending message…" : "Send message"}
            </button>
          </div>
        </form>
        {error !== "" && (
          <p className="state state-error" role="alert">
            {error}
          </p>
        )}
        {ack !== null && (
          <section
            className={`ack-panel ack-${ack.code.toLowerCase()}`}
            role="status"
            aria-label={`ACK ${ack.code}`}
          >
            <div className="ack-heading">
              <span
                className={`status-badge ${ack.code === "AA" ? "status-success" : ack.code === "AE" ? "status-warning" : "status-error"}`}
              >
                ACK {ack.code}
              </span>
              <p>{MEANINGS[ack.code] ?? "Unknown acknowledgement code."}</p>
            </div>
            <div className="ack-detail">
              <h3>Application response</h3>
              <p>{ack.text || "No response detail supplied."}</p>
            </div>
            <details>
              <summary>View raw acknowledgement</summary>
              <pre className="raw">{ack.raw}</pre>
            </details>
          </section>
        )}
      </section>
    </>
  );
}
