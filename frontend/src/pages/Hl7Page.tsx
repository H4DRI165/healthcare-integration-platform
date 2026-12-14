import { useState } from "react";
import { sendHl7 } from "../api/hl7";
import type { Ack } from "../api/hl7";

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
      <h1>
        Send HL7 <span className="tag tag-hl7v2">HL7V2</span>
      </h1>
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
        <p>
          <label htmlFor="hl7-message">Message, one segment per line</label>
        </p>
        <textarea
          id="hl7-message"
          rows={8}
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
            {sending ? "Sending" : "Send message"}
          </button>
        </div>
      </form>
      {error !== "" && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {ack !== null && (
        <section role="status">
          <h2 className={ack.code === "AA" ? undefined : "error"}>
            ACK {ack.code}
          </h2>
          <p>{MEANINGS[ack.code] ?? "Unknown acknowledgement code."}</p>
          <p>{ack.text}</p>
          <pre className="raw">{ack.raw}</pre>
        </section>
      )}
    </>
  );
}
